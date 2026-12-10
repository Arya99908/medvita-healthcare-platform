import { PLANS, type PlanTier } from "./plans";

export type SubscriptionSummary = {
  planTier: PlanTier;
  billingCycle: "monthly" | "annual";
  status: "trialing" | "active" | "past_due" | "canceled";
  provider: string;
  trialEndsAt: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  isLiveRecord: boolean;
};

type MinimalSupabaseClient = {
  from?: (table: string) => unknown;
};

/**
 * Resolves the caller's effective subscription tier safely on the server.
 * Defaults to `free` if no active subscription record exists or billing tables are absent.
 */
export async function getEffectiveSubscription(
  supabase: MinimalSupabaseClient,
  userId: string,
): Promise<SubscriptionSummary> {
  const fallback: SubscriptionSummary = {
    planTier: "free",
    billingCycle: "monthly",
    status: "active",
    provider: "free",
    trialEndsAt: null,
    currentPeriodEnd: null,
    cancelAtPeriodEnd: false,
    isLiveRecord: false,
  };

  if (!supabase || typeof supabase.from !== "function") return fallback;

  try {
    const query = supabase.from("subscriptions") as {
      select?: (cols: string) => {
        eq: (col: string, val: string) => {
          maybeSingle: () => Promise<{ data: Record<string, unknown> | null; error: unknown }>;
        };
      };
    };
    if (!query || typeof query.select !== "function") return fallback;

    const result = await query
      .select("plan_tier,billing_cycle,status,provider,trial_ends_at,current_period_end,cancel_at_period_end")
      .eq("user_id", userId)
      .maybeSingle();

    if (!result || result.error || !result.data) return fallback;

    const rawTier = String(result.data.plan_tier ?? "free");
    const planTier: PlanTier =
      rawTier === "family_plus" || rawTier === "care_pro" || rawTier === "clinic_b2b"
        ? rawTier
        : "free";
    const rawStatus = String(result.data.status ?? "active");
    const status =
      rawStatus === "trialing" || rawStatus === "past_due" || rawStatus === "canceled"
        ? rawStatus
        : "active";

    const trialEndsAt =
      typeof result.data.trial_ends_at === "string" ? result.data.trial_ends_at : null;
    const trialExpired =
      status === "trialing" && trialEndsAt ? new Date(trialEndsAt).getTime() <= Date.now() : false;

    return {
      planTier: status === "canceled" || status === "past_due" || trialExpired ? "free" : planTier,
      billingCycle: result.data.billing_cycle === "annual" ? "annual" : "monthly",
      status,
      provider: String(result.data.provider ?? "razorpay"),
      trialEndsAt,
      currentPeriodEnd:
        typeof result.data.current_period_end === "string"
          ? result.data.current_period_end
          : null,
      cancelAtPeriodEnd: Boolean(result.data.cancel_at_period_end),
      isLiveRecord: true,
    };
  } catch {
    return fallback;
  }
}

/**
 * Checks whether the user has remaining owned-household profile capacity under their subscription tier.
 * Collaborator roles (`caregiver`, `doctor`) never consume the caller's owned profile slots.
 */
export async function checkProfileCapacity(
  supabase: MinimalSupabaseClient,
  userId: string,
): Promise<{ allowed: boolean; maxProfiles: number; currentCount: number; planTier: PlanTier }> {
  const subscription = await getEffectiveSubscription(supabase, userId);
  const plan = PLANS[subscription.planTier];

  if (
    process.env.MEDVITA_ENFORCE_PLAN_LIMITS !== "true" ||
    !supabase ||
    typeof supabase.from !== "function"
  ) {
    return { allowed: true, maxProfiles: plan.maxProfiles, currentCount: 0, planTier: subscription.planTier };
  }

  try {
    const relQuery = supabase.from("patient_relationships") as {
      select?: (cols: string, opts?: { count?: "exact"; head?: boolean }) => {
        eq: (col: string, val: string) => {
          in?: (col2: string, vals: string[]) => Promise<{ count: number | null; error: unknown }>;
        } & Promise<{ count: number | null; error: unknown }>;
      };
    };
    if (!relQuery || typeof relQuery.select !== "function") {
      return { allowed: true, maxProfiles: plan.maxProfiles, currentCount: 0, planTier: subscription.planTier };
    }
    const baseEq = relQuery.select("id", { count: "exact", head: true }).eq("user_id", userId);
    const { count, error } =
      typeof baseEq.in === "function"
        ? await baseEq.in("relationship_role", ["patient", "guardian"])
        : await baseEq;
    if (error || typeof count !== "number") {
      return { allowed: true, maxProfiles: plan.maxProfiles, currentCount: 0, planTier: subscription.planTier };
    }
    return {
      allowed: count < plan.maxProfiles,
      maxProfiles: plan.maxProfiles,
      currentCount: count,
      planTier: subscription.planTier,
    };
  } catch {
    return { allowed: true, maxProfiles: plan.maxProfiles, currentCount: 0, planTier: subscription.planTier };
  }
}

/**
 * Checks write quota for NEW medications, documents, or upcoming appointments on a patient profile.
 * Invited Caregivers and Verified Doctors are strictly exempt when collaborating on a shared patient.
 * Existing records remain readable, printable, and exportable after subscription cancellation.
 */
export async function checkPatientQuota(
  supabase: MinimalSupabaseClient,
  userId: string,
  patientId: string,
  resource: "medication" | "document" | "appointment",
): Promise<{
  allowed: boolean;
  exemptCollaborator: boolean;
  planTier: PlanTier;
  limit: number | null;
  currentCount: number;
}> {
  const subscription = await getEffectiveSubscription(supabase, userId);
  const plan = PLANS[subscription.planTier];
  const limit =
    resource === "medication"
      ? plan.maxActiveMeds
      : resource === "appointment"
        ? plan.maxUpcomingAppointments
        : subscription.planTier === "free"
          ? 5
          : null;

  if (
    process.env.MEDVITA_ENFORCE_PLAN_LIMITS !== "true" ||
    limit === null ||
    !supabase ||
    typeof supabase.from !== "function"
  ) {
    return {
      allowed: true,
      exemptCollaborator: false,
      planTier: subscription.planTier,
      limit,
      currentCount: 0,
    };
  }

  try {
    const relQuery = supabase.from("patient_relationships") as {
      select?: (cols: string) => {
        eq: (c1: string, v1: string) => {
          eq: (c2: string, v2: string) => {
            maybeSingle: () => Promise<{ data: { relationship_role?: string } | null; error: unknown }>;
          };
        };
      };
    };
    if (relQuery?.select) {
      const relRes = await relQuery
        .select("relationship_role")
        .eq("patient_id", patientId)
        .eq("user_id", userId)
        .maybeSingle();
      const role = relRes?.data?.relationship_role;
      if (role === "caregiver" || role === "doctor") {
        return {
          allowed: true,
          exemptCollaborator: true,
          planTier: subscription.planTier,
          limit,
          currentCount: 0,
        };
      }
    }

    const table =
      resource === "medication"
        ? "medication_records"
        : resource === "appointment"
          ? "appointments"
          : "medical_documents";
    const resQuery = supabase.from(table) as {
      select?: (cols: string, opts?: { count?: "exact"; head?: boolean }) => {
        eq: (col: string, val: string) => Promise<{ count: number | null; error: unknown }>;
      };
    };
    if (!resQuery?.select) {
      return { allowed: true, exemptCollaborator: false, planTier: subscription.planTier, limit, currentCount: 0 };
    }
    const { count, error } = await resQuery
      .select("id", { count: "exact", head: true })
      .eq("patient_id", patientId);
    if (error || typeof count !== "number") {
      return { allowed: true, exemptCollaborator: false, planTier: subscription.planTier, limit, currentCount: 0 };
    }
    return {
      allowed: count < limit,
      exemptCollaborator: false,
      planTier: subscription.planTier,
      limit,
      currentCount: count,
    };
  } catch {
    return { allowed: true, exemptCollaborator: false, planTier: subscription.planTier, limit, currentCount: 0 };
  }
}
