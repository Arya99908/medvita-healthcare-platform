"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, CreditCard, ShieldCheck, Ticket, XCircle } from "lucide-react";
import PricingShowcase from "@/app/pricing/pricing-showcase";
import type { SubscriptionSummary } from "@/lib/billing/entitlements";
import { formatInr, PLANS, type BillingCycle, type PlanTier } from "@/lib/billing/plans";

export default function BillingPortal({
  subscription,
  profilesUsed,
  activeMedsUsed,
  docsUsed,
  initialRequestedPlan,
  initialRequestedCycle,
  initialPromoCode,
}: {
  subscription: SubscriptionSummary;
  profilesUsed: number;
  activeMedsUsed: number;
  docsUsed: number;
  initialRequestedPlan?: PlanTier;
  initialRequestedCycle?: BillingCycle;
  initialPromoCode?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [promoCode, setPromoCode] = useState(initialPromoCode ?? "");
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "info" | "success" | "error";
    text: string;
  } | null>(
    initialRequestedPlan && initialRequestedPlan !== "free" && initialRequestedPlan !== subscription.planTier
      ? {
          type: "info",
          text: `Selected ${PLANS[initialRequestedPlan].name} (${initialRequestedCycle ?? "annual"}). Click "Choose ${PLANS[initialRequestedPlan].name}" below to initialize checkout.`,
        }
      : null,
  );

  const currentPlan = PLANS[subscription.planTier];
  const profileLimit = currentPlan.maxProfiles;
  const isPaidActive = subscription.planTier !== "free";

  async function handleSelectPlan(tier: PlanTier, cycle: BillingCycle) {
    if (tier === "free") {
      if (isPaidActive) setConfirmCancel(true);
      else {
        setStatusMessage({
          type: "info",
          text: "Your household is currently on Care Free (₹0/forever). Core safety features never expire.",
        });
      }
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
            `Server verified ${data.planName ?? tier} (${formatInr(data.amountInr ?? 0)}/${cycle}). Configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Vercel to launch live payment popups.`,
        });
        return;
      }

      setStatusMessage({
        type: "success",
        text: `Razorpay order ${data.orderId} initialized for ${data.planName} (${formatInr(data.amountInr ?? 0)}). Complete verification through /api/billing/verify or webhook activation.`,
      });
    } catch {
      setStatusMessage({ type: "error", text: "Network error reaching /api/billing/checkout." });
    } finally {
      setBusy(false);
    }
  }

  async function handleRedeemPromo(e: FormEvent) {
    e.preventDefault();
    if (!promoCode.trim()) return;
    setBusy(true);
    setStatusMessage(null);
    try {
      const response = await fetch("/api/billing/redeem-trial", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: promoCode.trim() }),
      });
      const data = (await response.json()) as {
        redeemed?: boolean;
        clinicName?: string;
        trialDays?: number;
        error?: string;
      };
      if (!response.ok || !data.redeemed) {
        setStatusMessage({ type: "error", text: data.error ?? "Unable to redeem trial code." });
        return;
      }
      setStatusMessage({
        type: "success",
        text: `Redeemed ${data.trialDays}-day Family Plus trial pass via ${data.clinicName ?? "Clinic Partner"}!`,
      });
      setPromoCode("");
      router.refresh();
    } catch {
      setStatusMessage({ type: "error", text: "Network error validating trial code." });
    } finally {
      setBusy(false);
    }
  }

  async function handleCancelSubscription() {
    setBusy(true);
    setStatusMessage(null);
    try {
      const response = await fetch("/api/billing/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ immediate: subscription.status === "trialing" }),
      });
      const data = (await response.json()) as { message?: string; error?: string };
      if (!response.ok) {
        setStatusMessage({ type: "error", text: data.error ?? "Cancellation could not be processed." });
        return;
      }
      setConfirmCancel(false);
      setStatusMessage({
        type: "success",
        text:
          data.message ??
          "Subscription updated cleanly. Your medical records remain preserved and readable.",
      });
      router.refresh();
    } catch {
      setStatusMessage({ type: "error", text: "Network error cancelling subscription." });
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
              {currentPlan.name} ·{" "}
              <span style={{ textTransform: "capitalize" }}>
                {subscription.cancelAtPeriodEnd ? "Canceling at period end" : subscription.status}
              </span>
            </h2>
            <p>
              {subscription.isLiveRecord
                ? `Managed via ${subscription.provider} (${subscription.billingCycle} billing)${
                    subscription.currentPeriodEnd
                      ? ` · Period ends ${new Date(subscription.currentPeriodEnd).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`
                      : ""
                  }`
                : "Default Care Free entitlement — Emergency ICE card & core personal safety remain free forever."}
            </p>
          </div>
          <span className="account-card-icon">
            <CreditCard size={18} />
          </span>
        </div>

        <div className="billing-meters">
          <div className="billing-meter-item">
            <div className="billing-meter-label">
              <span>Owned family profiles</span>
              <strong>
                {profilesUsed} / {profileLimit === 999 ? "Unlimited" : profileLimit}
              </strong>
            </div>
            <progress
              max={profileLimit === 999 ? Math.max(profilesUsed, 1) : profileLimit}
              value={Math.min(profilesUsed, profileLimit)}
            />
          </div>
          <div className="billing-meter-item">
            <div className="billing-meter-label">
              <span>Active meds &amp; uploaded documents</span>
              <strong>
                {activeMedsUsed} meds · {docsUsed} files (
                {currentPlan.storageLimitMb >= 1024
                  ? `${Math.round(currentPlan.storageLimitMb / 1024)} GB`
                  : `${currentPlan.storageLimitMb} MB`}{" "}
                limit)
              </strong>
            </div>
            <progress max={100} value={Math.min(100, docsUsed * 10)} />
          </div>
        </div>

        <div className="billing-promo-row">
          <form onSubmit={handleRedeemPromo} className="billing-promo-form">
            <label htmlFor="clinic-promo-code">Clinic trial / promo code</label>
            <div className="billing-promo-controls">
              <input
                id="clinic-promo-code"
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value)}
                placeholder="e.g., MEDVITACLINIC14"
              />
              <button type="submit" className="secondary-button" disabled={busy || !promoCode.trim()}>
                <Ticket size={15} /> Redeem Pass
              </button>
            </div>
          </form>

          {isPaidActive && !subscription.cancelAtPeriodEnd && (
            <div className="billing-cancel-zone">
              {!confirmCancel ? (
                <button
                  type="button"
                  className="secondary-button"
                  disabled={busy}
                  onClick={() => setConfirmCancel(true)}
                >
                  <XCircle size={15} /> Cancel Subscription
                </button>
              ) : (
                <div className="billing-cancel-confirm" role="alert">
                  <span>All existing records &amp; PDFs stay readable if you cancel. Confirm?</span>
                  <button
                    type="button"
                    className="secondary-button"
                    disabled={busy}
                    onClick={() => setConfirmCancel(false)}
                  >
                    Keep Plan
                  </button>
                  <button
                    type="button"
                    className="primary-button"
                    style={{ background: "#b91c1c" }}
                    disabled={busy}
                    onClick={handleCancelSubscription}
                  >
                    Confirm Cancel
                  </button>
                </div>
              )}
            </div>
          )}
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
          <strong>Downgrade Safety Guarantee:</strong> Existing patient records, uploaded lab documents,
          emergency cards, and <code>/api/account/export</code> remain permanently readable and exportable
          even after canceling a paid subscription.
        </span>
      </div>
    </div>
  );
}
