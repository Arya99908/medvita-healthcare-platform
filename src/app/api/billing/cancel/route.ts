import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { assertSameOrigin, checkRateLimit } from "@/lib/billing/security";

const cancelSchema = z.object({
  immediate: z.boolean().optional().default(false),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Cross-origin cancellation rejected." }, { status: 403 });
  }

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const parsed = cancelSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid cancellation options." }, { status: 400 });
  }

  let userId: string | null = null;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getUser();
    if (!error && data?.user) userId = data.user.id;
  } catch {
    return NextResponse.json({ error: "Authentication service unavailable." }, { status: 503 });
  }

  if (!userId) {
    return NextResponse.json({ error: "Sign in to manage your subscription." }, { status: 401 });
  }

  const rate = checkRateLimit(`cancel:${userId}`, 10, 60_000);
  if (!rate.allowed) {
    return NextResponse.json({ error: "Too many requests. Try again shortly." }, { status: 429 });
  }

  const nowIso = new Date().toISOString();
  const admin = createAdminClient();
  const { data: existing } = await admin
    .from("subscriptions")
    .select("id,plan_tier,status")
    .eq("user_id", userId)
    .maybeSingle();

  if (!existing || existing.plan_tier === "free") {
    return NextResponse.json(
      { error: "No active paid subscription to cancel." },
      { status: 400 },
    );
  }

  // Preserves all existing patient records, PDFs, and emergency cards on downgrade/cancellation.
  const patch =
    parsed.data.immediate || existing.status === "trialing"
      ? {
          status: "canceled",
          plan_tier: "free",
          cancel_at_period_end: false,
          updated_at: nowIso,
        }
      : {
          cancel_at_period_end: true,
          updated_at: nowIso,
        };

  const { error } = await admin
    .from("subscriptions")
    .update(patch)
    .eq("user_id", userId);

  if (error) {
    return NextResponse.json({ error: "Unable to cancel subscription right now." }, { status: 500 });
  }

  return NextResponse.json({
    canceled: true,
    immediate: Boolean(parsed.data.immediate || existing.status === "trialing"),
    message:
      parsed.data.immediate || existing.status === "trialing"
        ? "Subscription canceled and reverted to Care Free. All existing patient records and PDFs remain readable and exportable."
        : "Auto-renewal canceled. Paid benefits remain active until the end of your current period; your health records remain safely readable afterward.",
  });
}
