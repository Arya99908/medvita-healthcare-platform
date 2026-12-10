import { afterEach, describe, expect, it, vi } from "vitest";
import { PLANS, formatInr, resolvePlanPriceInr, resolvePlanPricePaise } from "./plans";
import { checkPatientQuota, checkProfileCapacity, getEffectiveSubscription } from "./entitlements";

describe("billing plans & entitlement resolution", () => {
  const originalEnforce = process.env.MEDVITA_ENFORCE_PLAN_LIMITS;

  afterEach(() => {
    process.env.MEDVITA_ENFORCE_PLAN_LIMITS = originalEnforce;
    vi.clearAllMocks();
  });

  it("resolves exact server-side INR and minor-unit paise prices across tiers", () => {
    expect(resolvePlanPricePaise("free", "monthly")).toBe(0);
    expect(resolvePlanPricePaise("family_plus", "monthly")).toBe(24900);
    expect(resolvePlanPricePaise("family_plus", "annual")).toBe(199900);
    expect(resolvePlanPricePaise("care_pro", "annual")).toBe(399900);
    expect(resolvePlanPricePaise("clinic_b2b", "monthly")).toBe(99900);
    expect(resolvePlanPriceInr("family_plus", "annual")).toBe(1999);
    expect(formatInr(1999)).toBe("₹1,999");
  });

  it("enforces owned-profile slots when MEDVITA_ENFORCE_PLAN_LIMITS is active and exempts collaborators", async () => {
    process.env.MEDVITA_ENFORCE_PLAN_LIMITS = "true";

    const mockFreeSupabase = {
      from: (table: string) => {
        if (table === "subscriptions") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: null, error: null }),
              }),
            }),
          };
        }
        return {
          select: () => ({
            eq: () => ({
              in: async () => ({ count: 1, error: null }),
            }),
          }),
        };
      },
    };

    const freeCap = await checkProfileCapacity(mockFreeSupabase, "user-free");
    expect(freeCap.planTier).toBe("free");
    expect(freeCap.maxProfiles).toBe(PLANS.free.maxProfiles);
    expect(freeCap.allowed).toBe(false);

    const mockCollaboratorSupabase = {
      from: (table: string) => {
        if (table === "subscriptions") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: null, error: null }),
              }),
            }),
          };
        }
        if (table === "patient_relationships") {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: { relationship_role: "caregiver" },
                    error: null,
                  }),
                }),
              }),
            }),
          };
        }
        return {
          select: () => ({
            eq: async () => ({ count: 25, error: null }),
          }),
        };
      },
    };

    const caregiverCheck = await checkPatientQuota(
      mockCollaboratorSupabase,
      "caregiver-1",
      "patient-1",
      "medication",
    );
    expect(caregiverCheck.allowed).toBe(true);
    expect(caregiverCheck.exemptCollaborator).toBe(true);
  });

  it("reverts canceled or expired trial subscriptions cleanly to Care Free limits without deleting access", async () => {
    process.env.MEDVITA_ENFORCE_PLAN_LIMITS = "true";

    const expiredTrialSupabase = {
      from: (table: string) => {
        if (table === "subscriptions") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    plan_tier: "family_plus",
                    billing_cycle: "annual",
                    status: "trialing",
                    provider: "promo",
                    trial_ends_at: "2020-01-01T00:00:00.000Z",
                    current_period_end: "2020-01-01T00:00:00.000Z",
                    cancel_at_period_end: false,
                  },
                  error: null,
                }),
              }),
            }),
          };
        }
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { relationship_role: "patient" }, error: null }),
              }),
            }),
          }),
        };
      },
    };

    const effective = await getEffectiveSubscription(expiredTrialSupabase, "user-expired");
    expect(effective.planTier).toBe("free");
  });
});
