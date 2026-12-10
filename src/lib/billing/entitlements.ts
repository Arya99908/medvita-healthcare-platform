import { PLANS, type PlanTier } from "./plans";

export type SubscriptionSummary = {
  planTier: PlanTier;
  billingCycle: "monthly" | "annual";
  status: "trialing" | "active" | "past_due" | "canceled";
  provider: string;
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
      .select("plan_tier,billing_cycle,status,provider,current_period_end,cancel_at_period_end")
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

    return {
      planTier: status === "canceled" || status === "past_due" ? "free" : planTier,
      billingCycle: result.data.billing_cycle === "annual" ? "annual" : "monthly",
      status,
      provider: String(result.data.provider ?? "razorpay"),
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
 * Checks whether the user has remaining family profile capacity under their subscription tier.
 * Enforces `maxProfiles` when a live subscription/relationship count is retrievable and enforcement is enabled.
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
        eq: (col: string, val: string) => Promise<{ count: number | null; error: unknown }>;
      };
    };
    if (!relQuery || typeof relQuery.select !== "function") {
      return { allowed: true, maxProfiles: plan.maxProfiles, currentCount: 0, planTier: subscription.planTier };
    }
    const { count, error } = await relQuery
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId);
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
