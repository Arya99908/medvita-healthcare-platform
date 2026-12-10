import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { BillingCycle, PlanTier } from "@/lib/billing/plans";

export function verifyRazorpaySignature(
  rawBody: string,
  signatureHeader: string | null,
  webhookSecret: string,
): boolean {
  if (!signatureHeader || !webhookSecret) return false;
  const expected = createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
  const actualBuf = Buffer.from(signatureHeader, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");
  if (actualBuf.length !== expectedBuf.length) return false;
  return timingSafeEqual(actualBuf, expectedBuf);
}

type RazorpayNotes = {
  user_id?: string;
  plan_tier?: string;
  billing_cycle?: string;
};

type RazorpayWebhookPayload = {
  event?: string;
  payload?: {
    payment?: { entity?: { id?: string; notes?: RazorpayNotes } };
    subscription?: { entity?: { id?: string; customer_id?: string; current_end?: number; notes?: RazorpayNotes } };
    order?: { entity?: { id?: string; notes?: RazorpayNotes } };
  };
};

function parseTier(value?: string): PlanTier {
  if (value === "family_plus" || value === "care_pro" || value === "clinic_b2b") return value;
  return "free";
}

function parseCycle(value?: string): BillingCycle {
  return value === "annual" ? "annual" : "monthly";
}

export async function POST(request: Request) {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return NextResponse.json({ error: "Billing webhook secret is not configured." }, { status: 503 });
  }

  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature");
  if (!verifyRazorpaySignature(rawBody, signature, webhookSecret)) {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
  }

  let body: RazorpayWebhookPayload;
  try {
    body = JSON.parse(rawBody) as RazorpayWebhookPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const eventType = body.event ?? "unknown";
  const paymentEntity = body.payload?.payment?.entity;
  const subscriptionEntity = body.payload?.subscription?.entity;
  const orderEntity = body.payload?.order?.entity;

  const notes: RazorpayNotes =
    subscriptionEntity?.notes ?? paymentEntity?.notes ?? orderEntity?.notes ?? {};

  const eventId =
    request.headers.get("x-razorpay-event-id") ??
    `${eventType}:${subscriptionEntity?.id ?? paymentEntity?.id ?? orderEntity?.id ?? ""}`;

  if (!eventId || eventId.endsWith(":")) {
    return NextResponse.json({ error: "Missing event identifier." }, { status: 400 });
  }

  const admin = createAdminClient();

  const { data: existingEvent } = await admin
    .from("billing_webhook_events")
    .select("event_id")
    .eq("event_id", eventId)
    .maybeSingle();

  if (existingEvent) {
    return NextResponse.json({ status: "already_processed", eventId });
  }

  const userId = notes.user_id;
  if (userId) {
    const isCancellation =
      eventType === "subscription.cancelled" ||
      eventType === "subscription.halted" ||
      eventType === "payment.failed";
    const planTier = isCancellation ? "free" : parseTier(notes.plan_tier);
    const billingCycle = parseCycle(notes.billing_cycle);
    const now = new Date();
    const periodEnd = new Date(now);
    periodEnd.setDate(periodEnd.getDate() + (billingCycle === "annual" ? 365 : 30));

    const { error: upsertError } = await admin.from("subscriptions").upsert(
      {
        user_id: userId,
        plan_tier: planTier,
        billing_cycle: billingCycle,
        status: isCancellation ? "canceled" : "active",
        provider: "razorpay",
        provider_customer_id: subscriptionEntity?.customer_id ?? null,
        provider_subscription_id: subscriptionEntity?.id ?? paymentEntity?.id ?? null,
        current_period_start: now.toISOString(),
        current_period_end: subscriptionEntity?.current_end
          ? new Date(subscriptionEntity.current_end * 1000).toISOString()
          : periodEnd.toISOString(),
        cancel_at_period_end: isCancellation,
        updated_at: now.toISOString(),
      },
      { onConflict: "user_id" },
    );

    if (upsertError) {
      return NextResponse.json({ error: "Failed to persist subscription update." }, { status: 500 });
    }
  }

  await admin.from("billing_webhook_events").insert({
    event_id: eventId,
    provider: "razorpay",
    event_type: eventType,
    payload_summary: { hasUser: Boolean(userId) },
  });

  return NextResponse.json({ status: "processed", eventId });
}
