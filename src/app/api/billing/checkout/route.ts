import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import {
  PLANS,
  resolvePlanPriceInr,
  resolvePlanPricePaise,
  type BillingCycle,
  type PlanTier,
} from "@/lib/billing/plans";
import { assertSameOrigin, checkRateLimit } from "@/lib/billing/security";

const checkoutSchema = z.object({
  planTier: z.enum(["family_plus", "care_pro", "clinic_b2b"]),
  billingCycle: z.enum(["monthly", "annual"]).default("annual"),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Cross-origin checkout request rejected." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Choose a valid subscription plan." },
      { status: 400 },
    );
  }

  let user: { id: string; email?: string | null } | null = null;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getUser();
    if (!error && data?.user) user = data.user;
  } catch {
    return NextResponse.json({ error: "Authentication service unavailable." }, { status: 503 });
  }

  if (!user) {
    return NextResponse.json({ error: "Sign in to manage or upgrade your subscription." }, { status: 401 });
  }

  const rate = checkRateLimit(`checkout:${user.id}`, 12, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Too many checkout attempts. Retry in ${rate.retryAfterSec}s.` },
      { status: 429 },
    );
  }

  const tier: PlanTier = parsed.data.planTier;
  const cycle: BillingCycle = parsed.data.billingCycle;
  const plan = PLANS[tier];
  // Never accept client prices — resolve minor-unit paise strictly on the server.
  const amountPaise = resolvePlanPricePaise(tier, cycle);
  const amountInr = resolvePlanPriceInr(tier, cycle);

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    return NextResponse.json(
      {
        mode: "sandbox_unconfigured",
        configured: false,
        provider: "razorpay",
        planTier: tier,
        planName: plan.name,
        billingCycle: cycle,
        amountInr,
        amountPaise,
        currency: "INR",
        message:
          "Razorpay live merchant credentials are not configured in this environment. Test checkout previews are available in the live interactive demo.",
      },
      { status: 200 },
    );
  }

  const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  const receiptId = `mv_${user.id.slice(0, 8)}_${Date.now()}`;

  try {
    const response = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${authHeader}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: "INR",
        receipt: receiptId,
        notes: {
          user_id: user.id,
          plan_tier: tier,
          billing_cycle: cycle,
        },
      }),
    });

    const orderPayload = (await response.json()) as { id?: string; error?: { description?: string } };
    if (!response.ok || !orderPayload.id) {
      return NextResponse.json(
        { error: "Unable to initialize Razorpay order. Verify merchant configuration." },
        { status: 502 },
      );
    }

    return NextResponse.json({
      mode: "live",
      configured: true,
      provider: "razorpay",
      keyId,
      orderId: orderPayload.id,
      amountInr,
      amountPaise,
      currency: "INR",
      planTier: tier,
      planName: plan.name,
      billingCycle: cycle,
      prefillEmail: user.email ?? "",
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to connect to Razorpay right now." },
      { status: 502 },
    );
  }
}
