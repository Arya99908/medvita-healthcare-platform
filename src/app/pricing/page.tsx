import Link from "next/link";
import { ArrowLeft, CreditCard, ShieldCheck } from "lucide-react";
import PricingShowcase from "./pricing-showcase";

export default function PricingPage() {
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
            <ArrowLeft size={15} /> Presentation demo
          </Link>
          <Link href="/account/billing" className="account-back-link">
            <CreditCard size={15} /> Billing portal
          </Link>
          <Link href="/login" className="account-signout">
            Sign in
          </Link>
        </div>
      </header>

      <div className="pricing-page-shell">
        <div className="account-welcome">
          <span className="micro-label">TRANSPARENT FAMILY CARE PRICING</span>
          <h1>Plans built for multi-generational care</h1>
          <p>
            Start free for personal health safety and emergency readiness, then upgrade when orchestrating
            parents, children, caregivers, and longitudinal visit preparation across up to 6 profiles.
          </p>
        </div>

        <PricingShowcase />

        <div className="account-safety-note" style={{ marginTop: "18px" }}>
          <ShieldCheck size={17} />
          <span>
            Paid subscriptions support UPI Autopay, cards, and netbanking via Razorpay when merchant keys are
            active. No raw health data is ever sold or monetized.
          </span>
        </div>
      </div>
    </main>
  );
}
