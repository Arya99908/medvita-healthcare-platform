import Link from "next/link";
import { ArrowLeft, AlertTriangle } from "lucide-react";

export default function TermsOfServicePage() {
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
        <span className="micro-label">TERMS OF SERVICE &amp; CLINICAL BOUNDARIES</span>
        <h1>Terms of Service</h1>
        <p className="legal-updated">Effective Date: December 2026 · MEDVITA Healthcare Platform</p>

        <section>
          <h2>1. Non-Diagnostic Personal Organization Tool</h2>
          <p>
            MEDVITA is an operational personal health organizer, medication adherence tracker, caregiver coordination
            hub, and pre-visit preparation tool. MEDVITA is <strong>not</strong> a medical device (SaMD), does not
            provide clinical diagnoses, and never issues or modifies prescriptions autonomously.
          </p>
        </section>

        <section>
          <h2>2. Emergency Assistance Disclaimer</h2>
          <p>
            Emergency features provide quick access to locally stored medical cards and device <code>tel:</code>{" "}
            dialling actions to configured emergency numbers and caregivers. Always contact local emergency medical
            services (such as 108 / 112 in India) directly during urgent medical situations.
          </p>
        </section>

        <section>
          <h2>3. Account Responsibility &amp; Subscription Terms</h2>
          <p>
            Family Plus, Care Pro, and Clinic B2B subscriptions unlock expanded multi-profile capacity, cloud storage,
            OCR tools, and visit-preparation features cleanly governed by server-side entitlements. Free emergency
            cards and core accessibility tools remain available regardless of paid plan status.
          </p>
        </section>

        <div className="account-safety-note">
          <AlertTriangle size={17} />
          <span>Always consult a qualified medical professional before making clinical or medication changes.</span>
        </div>
      </article>
    </main>
  );
}
