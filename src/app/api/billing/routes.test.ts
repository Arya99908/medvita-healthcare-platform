import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { resetRateLimitsForTest } from "@/lib/billing/security";
import { POST as checkoutPost } from "./checkout/route";
import { POST as verifyPost } from "./verify/route";
import { POST as cancelPost } from "./cancel/route";
import { POST as redeemPost } from "./redeem-trial/route";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));

describe("billing API security, verify, cancel, and promo endpoints", () => {
  const originalKeySecret = process.env.RAZORPAY_KEY_SECRET;
  const originalKeyId = process.env.RAZORPAY_KEY_ID;

  afterEach(() => {
    process.env.RAZORPAY_KEY_SECRET = originalKeySecret;
    process.env.RAZORPAY_KEY_ID = originalKeyId;
    resetRateLimitsForTest();
    vi.clearAllMocks();
  });

  it("rejects unauthenticated and cross-site checkout requests and ignores forged client prices", async () => {
    const crossSiteRes = await checkoutPost(
      new Request("http://localhost/api/billing/checkout", {
        method: "POST",
        headers: { "sec-fetch-site": "cross-site", "content-type": "application/json" },
        body: JSON.stringify({ planTier: "family_plus", billingCycle: "annual" }),
      }),
    );
    expect(crossSiteRes.status).toBe(403);

    vi.mocked(createClient).mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: null }) },
    } as never);
    const unauthRes = await checkoutPost(
      new Request("http://localhost/api/billing/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ planTier: "family_plus", billingCycle: "annual" }),
      }),
    );
    expect(unauthRes.status).toBe(401);

    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: "u-1", email: "a@b.in" } }, error: null }),
      },
    } as never);
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;

    const sandboxRes = await checkoutPost(
      new Request("http://localhost/api/billing/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ planTier: "family_plus", billingCycle: "annual", amountInr: 1 }),
      }),
    );
    expect(sandboxRes.status).toBe(200);
    const json = (await sandboxRes.json()) as { amountInr: number; amountPaise: number };
    expect(json.amountInr).toBe(1999);
    expect(json.amountPaise).toBe(199900);
  });

  it("verifies Razorpay payment HMAC signatures strictly via timingSafeEqual", async () => {
    process.env.RAZORPAY_KEY_SECRET = "rzp_secret_abc";
    vi.mocked(createClient).mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "u-1" } }, error: null }) },
    } as never);

    const badRes = await verifyPost(
      new Request("http://localhost/api/billing/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          orderId: "order_1",
          paymentId: "pay_1",
          signature: "bad_signature_1234567890",
          planTier: "family_plus",
          billingCycle: "annual",
        }),
      }),
    );
    expect(badRes.status).toBe(401);

    const upsert = vi.fn().mockResolvedValue({ error: null });
    vi.mocked(createAdminClient).mockReturnValue({ from: () => ({ upsert }) } as never);
    const validSig = createHmac("sha256", "rzp_secret_abc").update("order_1|pay_1").digest("hex");

    const okRes = await verifyPost(
      new Request("http://localhost/api/billing/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          orderId: "order_1",
          paymentId: "pay_1",
          signature: validSig,
          planTier: "family_plus",
          billingCycle: "annual",
        }),
      }),
    );
    expect(okRes.status).toBe(200);
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({ user_id: "u-1", plan_tier: "family_plus", status: "active" }),
      { onConflict: "user_id" },
    );
  });

  it("redeems valid clinic trial codes once and supports safe cancellation", async () => {
    vi.mocked(createClient).mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "u-trial" } }, error: null }) },
    } as never);

    const upsert = vi.fn().mockResolvedValue({ error: null });
    const updatePromo = vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) });
    const insertRedemption = vi.fn().mockResolvedValue({ error: null });
    const priorLookup = vi
      .fn()
      .mockResolvedValueOnce({ data: null, error: null })
      .mockResolvedValueOnce({ data: { id: "red-1" }, error: null });

    vi.mocked(createAdminClient).mockReturnValue({
      from: (table: string) => {
        if (table === "trial_promo_codes") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    code: "MEDVITACLINIC14",
                    plan_tier: "family_plus",
                    trial_days: 14,
                    clinic_name: "Founding Clinic",
                    max_uses: 100,
                    used_count: 1,
                    expires_at: null,
                    active: true,
                  },
                  error: null,
                }),
              }),
            }),
            update: updatePromo,
          };
        }
        if (table === "trial_redemptions") {
          return {
            select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: priorLookup }) }) }),
            insert: insertRedemption,
          };
        }
        return {
          upsert,
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { id: "s-1", plan_tier: "family_plus", status: "trialing" },
                error: null,
              }),
            }),
          }),
          update: () => ({ eq: vi.fn().mockResolvedValue({ error: null }) }),
        };
      },
    } as never);

    const firstRedeem = await redeemPost(
      new Request("http://localhost/api/billing/redeem-trial", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code: "MEDVITACLINIC14" }),
      }),
    );
    expect(firstRedeem.status).toBe(200);

    const duplicateRedeem = await redeemPost(
      new Request("http://localhost/api/billing/redeem-trial", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code: "MEDVITACLINIC14" }),
      }),
    );
    expect(duplicateRedeem.status).toBe(409);

    const cancelRes = await cancelPost(
      new Request("http://localhost/api/billing/cancel", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ immediate: true }),
      }),
    );
    expect(cancelRes.status).toBe(200);
  });
});
