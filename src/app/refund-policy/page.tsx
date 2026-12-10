import Link from "next/link";
import { ArrowLeft, CreditCard } from "lucide-react";

export default function RefundPolicyPage() {
  return (
    <main className="account-page">
      <header className="account-topbar">
        <Link className="brand" href="/">
          <span className="brand-symbol" aria-hidden="true">
            <span />
            <span />
          </span>
          <span>
            med<span>vita</span>
          </span>
        </Link>
        <div className="account-top-actions">
          <Link href="/" className="account-back-link">
            <ArrowLeft size={15} /> Back to MEDVITA
          </Link>
        </div>
      </header>

      <article className="legal-doc-shell">
        <span className="micro-label">SUBSCRIPTION BILLING &amp; CANCELLATION</span>
        <h1>Refund &amp; Cancellation Policy</h1>
        <p className="legal-updated">Effective Date: December 2026 · MEDVITA Healthcare Platform</p>

        <section>
          <h2>1. 14-Day Risk-Free Trial &amp; Refunds</h2>
          <p>
            New paid Family Plus and Care Pro household subscriptions include a transparent 14-day evaluation window.
            Duplicate charges or accidental renewals reported within 7 days of billing are eligible for a full refund
            back to the original payment method.
          </p>
        </section>

        <section>
          <h2>2. Any-Time Cancellation</h2>
          <p>
            Subscribers may cancel recurring monthly or annual mandates at any time from{" "}
            <code>/account/billing</code> (or through their UPI Autopay / card mandate portal) with zero lock-in fees.
            Access continues cleanly through the end of the active paid billing cycle before reverting to Care Free
            while preserving read access to previously uploaded safety summaries.
          </p>
        </section>

        <div className="account-safety-note">
          <CreditCard size={17} />
          <span>All sandbox/prototype checkouts on the public demo are non-billable simulations and incur no charge.</span>
        </div>
      </article>
    </main>
  );
}
