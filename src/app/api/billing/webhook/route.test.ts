import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST, verifyRazorpaySignature } from "./route";
import { createAdminClient } from "@/lib/supabase/admin";

vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));

describe("razorpay billing webhook", () => {
  const originalSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

  afterEach(() => {
    process.env.RAZORPAY_WEBHOOK_SECRET = originalSecret;
    vi.clearAllMocks();
  });

  it("verifies HMAC-SHA256 signatures strictly", () => {
    const body = JSON.stringify({ event: "payment.captured" });
    const sig = createHmac("sha256", "test_secret").update(body).digest("hex");
    expect(verifyRazorpaySignature(body, sig, "test_secret")).toBe(true);
    expect(verifyRazorpaySignature(body, "bad_sig", "test_secret")).toBe(false);
    expect(verifyRazorpaySignature(body, null, "test_secret")).toBe(false);
  });

  it("rejects unauthorized signatures with 401", async () => {
    process.env.RAZORPAY_WEBHOOK_SECRET = "whsec_test_123";
    const req = new Request("http://localhost/api/billing/webhook", {
      method: "POST",
      headers: { "x-razorpay-signature": "tampered" },
      body: JSON.stringify({ event: "payment.captured" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("processes verified events once and deduplicates replays", async () => {
    process.env.RAZORPAY_WEBHOOK_SECRET = "whsec_test_123";
    const upsert = vi.fn().mockResolvedValue({ error: null });
    const insert = vi.fn().mockResolvedValue({ error: null });
    const maybeSingle = vi
      .fn()
      .mockResolvedValueOnce({ data: null, error: null })
      .mockResolvedValueOnce({ data: { event_id: "evt_1" }, error: null });

    vi.mocked(createAdminClient).mockReturnValue({
      from: (table: string) =>
        table === "billing_webhook_events"
          ? {
              select: () => ({ eq: () => ({ maybeSingle }) }),
              insert,
            }
          : { upsert },
    } as never);

    const payload = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_1",
            notes: { user_id: "u-1", plan_tier: "family_plus", billing_cycle: "annual" },
          },
        },
      },
    });
    const signature = createHmac("sha256", "whsec_test_123").update(payload).digest("hex");

    const firstRes = await POST(
      new Request("http://localhost/api/billing/webhook", {
        method: "POST",
        headers: {
          "x-razorpay-signature": signature,
          "x-razorpay-event-id": "evt_1",
        },
        body: payload,
      }),
    );
    expect(firstRes.status).toBe(200);
    expect(await firstRes.json()).toEqual({ status: "processed", eventId: "evt_1" });
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: "u-1",
        plan_tier: "family_plus",
        billing_cycle: "annual",
        status: "active",
      }),
      { onConflict: "user_id" },
    );

    const replayRes = await POST(
      new Request("http://localhost/api/billing/webhook", {
        method: "POST",
        headers: {
          "x-razorpay-signature": signature,
          "x-razorpay-event-id": "evt_1",
        },
        body: payload,
      }),
    );
    expect(replayRes.status).toBe(200);
    expect(await replayRes.json()).toEqual({ status: "already_processed", eventId: "evt_1" });
    expect(insert).toHaveBeenCalledTimes(1);
  });
});
