import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { assertSameOrigin, checkRateLimit } from "@/lib/billing/security";

const redeemSchema = z.object({
  code: z.string().trim().min(4, "Enter a clinic trial or promo code.").max(40),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Cross-origin redemption rejected." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = redeemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Enter a valid trial code." },
      { status: 400 },
    );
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
    return NextResponse.json({ error: "Sign in before redeeming a clinic trial pass." }, { status: 401 });
  }

  const rate = checkRateLimit(`redeem:${userId}`, 8, 60_000);
  if (!rate.allowed) {
    return NextResponse.json({ error: "Too many promo attempts. Wait a minute." }, { status: 429 });
  }

  const normalizedCode = parsed.data.code.toUpperCase();
  const admin = createAdminClient();

  const { data: promo, error: promoError } = await admin
    .from("trial_promo_codes")
    .select("code,plan_tier,trial_days,clinic_name,max_uses,used_count,expires_at,active")
    .eq("code", normalizedCode)
    .maybeSingle();

  if (promoError || !promo || !promo.active) {
    return NextResponse.json({ error: "Trial code not recognized or no longer active." }, { status: 404 });
  }

  if (promo.expires_at && new Date(promo.expires_at).getTime() <= Date.now()) {
    return NextResponse.json({ error: "This clinic trial pass has expired." }, { status: 410 });
  }

  if (promo.used_count >= promo.max_uses) {
    return NextResponse.json({ error: "This clinic trial pass has reached its allocation limit." }, { status: 409 });
  }

  const { data: prior } = await admin
    .from("trial_redemptions")
    .select("id")
    .eq("code", normalizedCode)
    .eq("user_id", userId)
    .maybeSingle();

  if (prior) {
    return NextResponse.json(
      { error: "This trial code has already been redeemed for your household." },
      { status: 409 },
    );
  }

  const { error: redeemError } = await admin.from("trial_redemptions").insert({
    code: normalizedCode,
    user_id: userId,
  });

  if (redeemError) {
    return NextResponse.json({ error: "Unable to claim this trial pass right now." }, { status: 409 });
  }

  await admin
    .from("trial_promo_codes")
    .update({ used_count: Number(promo.used_count) + 1 })
    .eq("code", normalizedCode);

  const now = new Date();
  const trialEnd = new Date(now);
  trialEnd.setDate(trialEnd.getDate() + Number(promo.trial_days));

  const { error: subError } = await admin.from("subscriptions").upsert(
    {
      user_id: userId,
      plan_tier: promo.plan_tier,
      billing_cycle: "annual",
      status: "trialing",
      provider: "promo",
      provider_subscription_id: `promo:${normalizedCode}`,
      trial_ends_at: trialEnd.toISOString(),
      current_period_start: now.toISOString(),
      current_period_end: trialEnd.toISOString(),
      cancel_at_period_end: false,
      updated_at: now.toISOString(),
    },
    { onConflict: "user_id" },
  );

  if (subError) {
    return NextResponse.json({ error: "Trial recorded, but subscription update failed." }, { status: 500 });
  }

  return NextResponse.json({
    redeemed: true,
    code: normalizedCode,
    clinicName: promo.clinic_name,
    planTier: promo.plan_tier,
    trialDays: promo.trial_days,
    trialEndsAt: trialEnd.toISOString(),
  });
}
