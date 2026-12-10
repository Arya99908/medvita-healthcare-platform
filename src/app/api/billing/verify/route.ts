import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { assertSameOrigin, checkRateLimit } from "@/lib/billing/security";

const verifySchema = z.object({
  orderId: z.string().trim().min(4),
  paymentId: z.string().trim().min(4),
  signature: z.string().trim().min(16),
  planTier: z.enum(["family_plus", "care_pro", "clinic_b2b"]),
  billingCycle: z.enum(["monthly", "annual"]).default("annual"),
});

export function verifyRazorpayPaymentSignature(
  orderId: string,
  paymentId: string,
  signature: string,
  keySecret: string,
): boolean {
  if (!orderId || !paymentId || !signature || !keySecret) return false;
  const expected = createHmac("sha256", keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
  const actualBuf = Buffer.from(signature, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");
  if (actualBuf.length !== expectedBuf.length) return false;
  return timingSafeEqual(actualBuf, expectedBuf);
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Cross-origin verification rejected." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = verifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid payment verification payload." },
      { status: 400 },
    );
  }

  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret) {
    return NextResponse.json({ error: "Payment verification secret is not configured." }, { status: 503 });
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
    return NextResponse.json({ error: "Sign in to verify payment." }, { status: 401 });
  }

  const rate = checkRateLimit(`verify:${userId}`, 15, 60_000);
  if (!rate.allowed) {
    return NextResponse.json({ error: "Too many verification attempts." }, { status: 429 });
  }

  const { orderId, paymentId, signature, planTier, billingCycle } = parsed.data;
  if (!verifyRazorpayPaymentSignature(orderId, paymentId, signature, keySecret)) {
    return NextResponse.json({ error: "Invalid payment signature." }, { status: 401 });
  }

  const now = new Date();
  const periodEnd = new Date(now);
  periodEnd.setDate(periodEnd.getDate() + (billingCycle === "annual" ? 365 : 30));

  const admin = createAdminClient();
  const { error: upsertError } = await admin.from("subscriptions").upsert(
    {
      user_id: userId,
      plan_tier: planTier,
      billing_cycle: billingCycle,
      status: "active",
      provider: "razorpay",
      provider_subscription_id: paymentId,
      current_period_start: now.toISOString(),
      current_period_end: periodEnd.toISOString(),
      cancel_at_period_end: false,
      updated_at: now.toISOString(),
    },
    { onConflict: "user_id" },
  );

  if (upsertError) {
    return NextResponse.json({ error: "Unable to record verified subscription." }, { status: 500 });
  }

  return NextResponse.json({
    verified: true,
    planTier,
    billingCycle,
    currentPeriodEnd: periodEnd.toISOString(),
  });
}
