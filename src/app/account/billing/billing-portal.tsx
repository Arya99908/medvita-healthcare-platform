"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, CreditCard, ShieldCheck } from "lucide-react";
import PricingShowcase from "@/app/pricing/pricing-showcase";
import type { SubscriptionSummary } from "@/lib/billing/entitlements";
import { formatInr, PLANS, type BillingCycle, type PlanTier } from "@/lib/billing/plans";

export default function BillingPortal({
  subscription,
  profilesUsed,
}: {
  subscription: SubscriptionSummary;
  profilesUsed: number;
}) {
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: "info" | "success" | "error"; text: string } | null>(null);

  const currentPlan = PLANS[subscription.planTier];
  const profileLimit = currentPlan.maxProfiles;

  async function handleSelectPlan(tier: PlanTier, cycle: BillingCycle) {
    if (tier === "free") {
      setStatusMessage({
        type: "info",
        text: "To downgrade cleanly at period end, cancel any active mandate in your UPI / card provider or contact support.",
      });
      return;
    }

    setBusy(true);
    setStatusMessage(null);
    try {
      const response = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planTier: tier, billingCycle: cycle }),
      });
      const data = (await response.json()) as {
        mode?: string;
        configured?: boolean;
        orderId?: string;
        amountInr?: number;
        planName?: string;
        message?: string;
        error?: string;
      };

      if (!response.ok) {
        setStatusMessage({ type: "error", text: data.error ?? "Checkout initialization failed." });
        return;
      }

      if (!data.configured) {
        setStatusMessage({
          type: "info",
          text:
            data.message ??
            `Server verified ${data.planName ?? tier} (${formatInr(data.amountInr ?? 0)}/${cycle}). Configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Vercel to launch live payment popups, or use the Customer Onboarding Demo on "/" to preview the interactive checkout sheet.`,
        });
        return;
      }

      setStatusMessage({
        type: "success",
        text: `Razorpay order ${data.orderId} initialized for ${data.planName} (${formatInr(data.amountInr ?? 0)}). Complete verification through Razorpay webhook activation.`,
      });
    } catch {
      setStatusMessage({ type: "error", text: "Network error reaching /api/billing/checkout." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="billing-portal-stack">
      <section className="account-card" aria-labelledby="active-plan-heading">
        <div className="account-card-heading">
          <div>
            <span className="micro-label">SUBSCRIPTION STATUS</span>
            <h2 id="active-plan-heading">
              {currentPlan.name} · <span style={{ textTransform: "capitalize" }}>{subscription.status}</span>
            </h2>
            <p>
              {subscription.isLiveRecord
                ? `Managed via ${subscription.provider} (${subscription.billingCycle} billing)`
                : "Default free entitlement — no active paid mandate on this account."}
            </p>
          </div>
          <span className="account-card-icon">
            <CreditCard size={18} />
          </span>
        </div>

        <div className="billing-meters">
          <div className="billing-meter-item">
            <div className="billing-meter-label">
              <span>Connected family profiles</span>
              <strong>
                {profilesUsed} / {profileLimit === 999 ? "Unlimited" : profileLimit}
              </strong>
            </div>
            <progress max={profileLimit === 999 ? Math.max(profilesUsed, 1) : profileLimit} value={profilesUsed} />
          </div>
          <div className="billing-meter-item">
            <div className="billing-meter-label">
              <span>Encrypted vault allowance</span>
              <strong>
                {currentPlan.storageLimitMb >= 1024
                  ? `${Math.round(currentPlan.storageLimitMb / 1024)} GB`
                  : `${currentPlan.storageLimitMb} MB`}
              </strong>
            </div>
            <progress max={100} value={12} />
          </div>
        </div>

        {statusMessage && (
          <div
            className={`account-form-message ${statusMessage.type === "error" ? "error" : "success"}`}
            role="status"
          >
            {statusMessage.type === "error" ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
            <span>{statusMessage.text}</span>
          </div>
        )}
      </section>

      <PricingShowcase
        activeTier={subscription.planTier}
        onSelectPlan={handleSelectPlan}
        actionPending={busy}
      />

      <div className="account-safety-note">
        <ShieldCheck size={17} />
        <span>
          Subscription entitlements are stored in <code>public.subscriptions</code> with Row Level Security
          (read-only for account owners; updated exclusively by signature-verified payment webhooks).
        </span>
      </div>
    </div>
  );
}
