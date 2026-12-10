import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getEffectiveSubscription } from "@/lib/billing/entitlements";
import type { BillingCycle, PlanTier } from "@/lib/billing/plans";
import BillingPortal from "./billing-portal";
import { signOut } from "../actions";

export default async function AccountBillingPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string; cycle?: string; code?: string }>;
}) {
  const params = await searchParams;
  const requestedPlan: PlanTier | undefined =
    params.plan === "family_plus" || params.plan === "care_pro" || params.plan === "clinic_b2b"
      ? params.plan
      : undefined;
  const requestedCycle: BillingCycle | undefined =
    params.cycle === "monthly" || params.cycle === "annual" ? params.cycle : undefined;
  const requestedCode =
    params.code && /^[A-Za-z0-9_-]{4,40}$/.test(params.code.trim())
      ? params.code.trim().toUpperCase()
      : undefined;

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    const query = new URLSearchParams();
    if (requestedPlan) {
      query.set("plan", requestedPlan);
      query.set("cycle", requestedCycle ?? "annual");
    }
    if (requestedCode) {
      query.set("code", requestedCode);
    }
    const nextSuffix = query.toString() ? `?${query.toString()}` : "";
    redirect(`/login?next=${encodeURIComponent(`/account/billing${nextSuffix}`)}`);
  }

  const [subscription, { data: ownedRels }, { count: medsCount }, { count: docsCount }] =
    await Promise.all([
      getEffectiveSubscription(supabase, user.id),
      supabase
        .from("patient_relationships")
        .select("patient_id")
        .eq("user_id", user.id)
        .in("relationship_role", ["patient", "guardian"]),
      supabase.from("medication_records").select("id", { count: "exact", head: true }),
      supabase.from("medical_documents").select("id", { count: "exact", head: true }),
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
          <p>Review your active tier, profile slot capacity, clinic trial codes, and cancellation options.</p>
        </div>

        <BillingPortal
          subscription={subscription}
          profilesUsed={ownedRels?.length ?? 0}
          activeMedsUsed={medsCount ?? 0}
          docsUsed={docsCount ?? 0}
          initialRequestedPlan={requestedPlan}
          initialRequestedCycle={requestedCycle}
          initialPromoCode={requestedCode}
        />
      </div>
    </main>
  );
}
