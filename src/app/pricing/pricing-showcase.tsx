"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, CreditCard, ShieldCheck, Sparkles } from "lucide-react";
import {
  FREE_VS_PAID_ROWS,
  PLAN_ORDER,
  PLANS,
  formatInr,
  type BillingCycle,
  type PlanTier,
} from "@/lib/billing/plans";

export default function PricingShowcase({
  activeTier,
  onSelectPlan,
  actionPending,
}: {
  activeTier?: PlanTier;
  onSelectPlan?: (tier: PlanTier, cycle: BillingCycle) => void;
  actionPending?: boolean;
}) {
  const [cycle, setCycle] = useState<BillingCycle>("annual");

  return (
    <div className="pricing-showcase">
      <div className="pricing-cycle-row" role="group" aria-label="Billing interval">
        <button
          type="button"
          className={`pricing-cycle-btn ${cycle === "monthly" ? "active" : ""}`}
          onClick={() => setCycle("monthly")}
        >
          Monthly Billing
        </button>
        <button
          type="button"
          className={`pricing-cycle-btn ${cycle === "annual" ? "active" : ""}`}
          onClick={() => setCycle("annual")}
        >
          Annual Billing <span className="pricing-save-pill">Save ~33%</span>
        </button>
      </div>

      <div className="pricing-grid">
        {PLAN_ORDER.map((tierId) => {
          const plan = PLANS[tierId];
          const price = cycle === "annual" ? plan.annualInr : plan.monthlyInr;
          const usd = cycle === "annual" ? plan.annualUsd : plan.monthlyUsd;
          const isCurrent = activeTier === tierId;
          const isPopular = tierId === "family_plus";

          return (
            <article
              key={plan.id}
              className={`pricing-card ${isPopular ? "featured" : ""} ${isCurrent ? "current" : ""}`}
            >
              <div className="pricing-card-head">
                <div>
                  <h3>{plan.name}</h3>
                  <p>{plan.tagline}</p>
                </div>
                {plan.badge && (
                  <span className={`pricing-badge ${isPopular ? "rose" : ""}`}>
                    {isPopular && <Sparkles size={12} />} {plan.badge}
                  </span>
                )}
              </div>

              <div className="pricing-price-block">
                <strong>{price === 0 ? "₹0" : formatInr(price)}</strong>
                <span>
                  {price === 0
                    ? "/ forever"
                    : `/ ${cycle === "annual" ? "year" : "month"} (~$${usd})`}
                </span>
              </div>

              <ul className="pricing-feature-list">
                {plan.highlights.map((item) => (
                  <li key={item}>
                    <Check size={15} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="pricing-card-cta">
                {isCurrent ? (
                  <button type="button" className="secondary-button" disabled>
                    Current Active Plan
                  </button>
                ) : onSelectPlan ? (
                  <button
                    type="button"
                    disabled={actionPending}
                    className={isPopular ? "primary-button" : "secondary-button"}
                    onClick={() => onSelectPlan(plan.id, cycle)}
                  >
                    <CreditCard size={15} />
                    {plan.id === "free" ? "Stay on Care Free" : `Choose ${plan.name}`}
                  </button>
                ) : (
                  <Link
                    href={
                      plan.id === "free"
                        ? "/login"
                        : `/account/billing?plan=${plan.id}&cycle=${cycle}`
                    }
                    className={isPopular ? "primary-button" : "secondary-button"}
                  >
                    {plan.id === "free" ? "Start Free Account" : `Start ${plan.name}`}
                  </Link>
                )}
              </div>
            </article>
          );
        })}
      </div>

      <section className="pricing-comparison-card" aria-labelledby="comparison-heading">
        <div className="pricing-comparison-head">
          <ShieldCheck size={18} />
          <div>
            <h2 id="comparison-heading">Ethical Healthcare Free vs. Paid Guarantee</h2>
            <p>
              MEDVITA never locks Emergency Assistance, allergy warnings, ICE cards, core 5-medication checklists,
              or WCAG Dark/High-Contrast accessibility behind a paywall.
            </p>
          </div>
        </div>
        <div className="pricing-table-wrap">
          <table className="pricing-comparison-table">
            <thead>
              <tr>
                <th>MEDVITA Capability</th>
                <th>Care Free (₹0)</th>
                <th>Family Plus / Care Pro (Paid)</th>
              </tr>
            </thead>
            <tbody>
              {FREE_VS_PAID_ROWS.map((row) => (
                <tr key={row.area}>
                  <td><strong>{row.area}</strong></td>
                  <td>{row.freeTier}</td>
                  <td>{row.paidTier}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
