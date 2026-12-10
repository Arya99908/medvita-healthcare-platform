import { afterEach, describe, expect, it, vi } from "vitest";
import { PLANS, formatInr, resolvePlanPriceInr } from "./plans";
import { checkProfileCapacity, getEffectiveSubscription } from "./entitlements";

describe("billing plans & entitlement resolution", () => {
  const originalEnforce = process.env.MEDVITA_ENFORCE_PLAN_LIMITS;

  afterEach(() => {
    process.env.MEDVITA_ENFORCE_PLAN_LIMITS = originalEnforce;
    vi.clearAllMocks();
  });

  it("resolves exact server-side INR prices across tiers and billing cycles", () => {
    expect(resolvePlanPriceInr("free", "monthly")).toBe(0);
    expect(resolvePlanPriceInr("free", "annual")).toBe(0);
    expect(resolvePlanPriceInr("family_plus", "monthly")).toBe(249);
    expect(resolvePlanPriceInr("family_plus", "annual")).toBe(1999);
    expect(resolvePlanPriceInr("care_pro", "annual")).toBe(3999);
    expect(resolvePlanPriceInr("clinic_b2b", "monthly")).toBe(999);
    expect(formatInr(1999)).toBe("₹1,999");
  });

  it("enforces family profile slots when MEDVITA_ENFORCE_PLAN_LIMITS is active", async () => {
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
            eq: async () => ({ count: 1, error: null }),
          }),
        };
      },
    };

    const freeCap = await checkProfileCapacity(mockFreeSupabase, "user-free");
    expect(freeCap.planTier).toBe("free");
    expect(freeCap.maxProfiles).toBe(PLANS.free.maxProfiles);
    expect(freeCap.allowed).toBe(false);

    const mockPlusSupabase = {
      from: (table: string) => {
        if (table === "subscriptions") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    plan_tier: "family_plus",
                    billing_cycle: "annual",
                    status: "active",
                    provider: "razorpay",
                    current_period_end: "2027-12-01T00:00:00.000Z",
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
            eq: async () => ({ count: 3, error: null }),
          }),
        };
      },
    };

    const sub = await getEffectiveSubscription(mockPlusSupabase, "user-plus");
    expect(sub.planTier).toBe("family_plus");
    const plusCap = await checkProfileCapacity(mockPlusSupabase, "user-plus");
    expect(plusCap.allowed).toBe(true);
    expect(plusCap.maxProfiles).toBe(6);
  });
});
