import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";

export default function PrivacyPolicyPage() {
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
        <span className="micro-label">DATA PRIVACY &amp; DPDP ACT 2023 ALIGNMENT</span>
        <h1>Privacy Policy</h1>
        <p className="legal-updated">Effective Date: December 2026 · MEDVITA Healthcare Platform</p>

        <section>
          <h2>1. Purpose &amp; Scope</h2>
          <p>
            MEDVITA helps individuals and families organize health observations, medication schedules, caregiver
            handovers, medical calendar events, and personal documents. The public demonstration at <code>/</code>{" "}
            uses synthetic fictional personas stored only in your browser session; authenticated workspace accounts
            store records under strict tenant isolation in Supabase PostgreSQL with Row Level Security (RLS).
          </p>
        </section>

        <section>
          <h2>2. Children &amp; Adolescent Privacy Shield</h2>
          <p>
            Consistent with India&apos;s Digital Personal Data Protection (DPDP) Act, 2023, guardian registration for
            minors requires explicit guardian attestation. Sensitive adolescent entries flagged private are isolated
            from general caregiver summaries and shared family exports.
          </p>
        </section>

        <section>
          <h2>3. Zero Raw Health Data Resale</h2>
          <p>
            MEDVITA never sells, rents, or brokers identifiable personal health data to advertisers, data brokers, or
            unrelated third parties. Any diagnostic or pharmacy partner actions occur strictly on an explicit opt-in
            basis initiated by the account holder.
          </p>
        </section>

        <section>
          <h2>4. Data Portability &amp; Erasure Rights</h2>
          <p>
            Authenticated users can download a portable JSON copy of their stored account records via{" "}
            <code>/api/account/export</code> or submit a re-authenticated account deletion request inside{" "}
            <code>/account</code>.
          </p>
        </section>

        <div className="account-safety-note">
          <ShieldCheck size={17} />
          <span>Questions or privacy grievances may be directed through the MEDVITA project administrator.</span>
        </div>
      </article>
    </main>
  );
}
