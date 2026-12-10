import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getEffectiveSubscription } from "@/lib/billing/entitlements";
import BillingPortal from "./billing-portal";
import { signOut } from "../actions";

export default async function AccountBillingPage() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login?next=/account/billing");

  const [subscription, { count: profilesCount }] = await Promise.all([
    getEffectiveSubscription(supabase, user.id),
    supabase
      .from("patient_relationships")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id),
  ]);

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
          <Link href="/account" className="account-back-link">
            <ArrowLeft size={15} /> Patient profiles
          </Link>
          <Link href="/pricing" className="account-back-link">
            <ShieldCheck size={15} /> Public pricing
          </Link>
          <form action={signOut}>
            <button type="submit" className="account-signout">
              Sign out
            </button>
          </form>
        </div>
      </header>

      <div className="pricing-page-shell">
        <div className="account-welcome">
          <span className="micro-label">SUBSCRIPTION &amp; ENTITLEMENTS PORTAL</span>
          <h1>Household Billing &amp; Plan Management</h1>
          <p>Review your active tier, profile slot capacity, and upgrade options cleanly.</p>
        </div>

        <BillingPortal subscription={subscription} profilesUsed={profilesCount ?? 0} />
      </div>
    </main>
  );
}
