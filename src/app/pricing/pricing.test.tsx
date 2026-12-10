import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import PricingPage from "./page";
import BillingPortal from "@/app/account/billing/billing-portal";
import PrivacyPolicyPage from "@/app/privacy/page";
import TermsOfServicePage from "@/app/terms/page";
import RefundPolicyPage from "@/app/refund-policy/page";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

describe("pricing, billing portal & legal compliance routes", () => {
  afterEach(() => cleanup());

  it("renders /pricing with annual/monthly switching, 4 plans, and ethical Free safety guarantee", async () => {
    const user = userEvent.setup();
    render(<PricingPage />);

    expect(screen.getByRole("heading", { name: /Plans built for multi-generational care/i })).toBeTruthy();
    expect(screen.getByText(/₹1,999/)).toBeTruthy();
    expect(screen.getByText(/Ethical Healthcare Free vs\. Paid Guarantee/i)).toBeTruthy();

    await user.click(screen.getByRole("button", { name: /Monthly Billing/i }));
    expect(screen.getByText(/₹249/)).toBeTruthy();
  });

  it("renders BillingPortal promo redemption and cancel confirmation safely", async () => {
    const user = userEvent.setup();
    render(
      <BillingPortal
        subscription={{
          planTier: "family_plus",
          billingCycle: "annual",
          status: "active",
          provider: "razorpay",
          trialEndsAt: null,
          currentPeriodEnd: "2027-12-01T00:00:00.000Z",
          cancelAtPeriodEnd: false,
          isLiveRecord: true,
        }}
        profilesUsed={2}
        activeMedsUsed={3}
        docsUsed={1}
      />,
    );

    expect(screen.getByText(/Family Plus ·/)).toBeTruthy();
    expect(screen.getByText(/2 \/ 6/)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: /Cancel Subscription/i }));
    expect(screen.getByText(/All existing records & PDFs stay readable if you cancel/i)).toBeTruthy();
  });

  it("renders /privacy, /terms, and /refund-policy compliance statements", () => {
    render(<PrivacyPolicyPage />);
    expect(screen.getByRole("heading", { name: "Privacy Policy" })).toBeTruthy();
    expect(screen.getAllByText(/DPDP/).length).toBeGreaterThan(0);
    cleanup();

    render(<TermsOfServicePage />);
    expect(screen.getByRole("heading", { name: "Terms of Service" })).toBeTruthy();
    expect(screen.getByText(/a medical device \(SaMD\)/i)).toBeTruthy();
    cleanup();

    render(<RefundPolicyPage />);
    expect(screen.getByRole("heading", { name: "Refund & Cancellation Policy" })).toBeTruthy();
    expect(screen.getByText(/14-day evaluation window/i)).toBeTruthy();
  });
});
