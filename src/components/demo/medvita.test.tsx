import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Medvita from "./medvita";
import { DemoFilePreview } from "./ui";

const destinations = [
  "Overview",
  "My Health Profile",
  "Child Health",
  "Adolescent Health",
  "Adult Health",
  "Elderly Care",
  "Medical History",
  "Medical Documents",
  "Medications",
  "AI Health Intelligence",
  "Remedies & Wellness",
  "Exercise",
  "Food & Nutrition",
  "Habits & Lifestyle",
  "Medical Calendar",
  "Caregiver Management",
  "Doctor Dashboard",
  "Hospital Records",
  "Emergency Assistance",
  "Analytics & Reports",
  "Notifications",
  "Settings",
];

describe("live MedVita prototype controls", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, "", "/");
    window.scrollTo = vi.fn();
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query.includes("max-width") ? false : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
  });
  afterEach(() => cleanup());

  it("opens every main navigation destination without rendering an error state", async () => {
    const user = userEvent.setup();
    render(<Medvita />);
    const navigation = await screen.findByRole("navigation", { name: "Main navigation" });

    for (const destination of destinations) {
      await user.click(within(navigation).getByRole("button", { name: destination }));
      if (destination === "Overview") {
        expect(await screen.findByRole("heading", { name: "Your health, at a glance" })).toBeTruthy();
      } else {
        expect(await screen.findByRole("heading", { name: destination, level: 1 })).toBeTruthy();
      }
      expect(screen.queryByRole("alert", { name: /could not be displayed/i })).toBeNull();
    }
  });

  it("links the overview to the PowerPoint demo video", async () => {
    render(<Medvita />);
    await screen.findByRole("heading", { name: "Your health, at a glance" });

    const videoLink = screen.getByRole("link", { name: "Watch PowerPoint demo" });
    expect(videoLink.getAttribute("href")).toBe("/MEDVITA_SCI-MTK-002_PowerPoint_Demo.mp4");
    expect(videoLink.getAttribute("target")).toBe("_blank");
    expect(videoLink.getAttribute("rel")).toBe("noopener noreferrer");
  });

  it("switches family profiles and responds to theme, chart-range, search, and emergency controls", async () => {
    const user = userEvent.setup();
    render(<Medvita />);
    await screen.findByRole("heading", { name: "Your health, at a glance" });

    await user.click(screen.getByRole("button", { name: "Currently caring for Rajesh Sharma" }));
    await user.click(within(screen.getByRole("listbox", { name: "Family members" })).getByRole("option", { name: /Aarav Sharma/ }));
    expect(screen.getByRole("button", { name: "Currently caring for Aarav Sharma" })).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Switch to dark mode" }));
    expect(screen.getByRole("button", { name: "Switch to light mode" })).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Analytics & Reports" }));
    const rangeTabs = screen.getByRole("tablist", { name: "Chart time range tabs" });
    await user.click(within(rangeTabs).getByRole("tab", { name: "7D" }));
    expect(within(rangeTabs).getByRole("tab", { name: "7D" }).getAttribute("aria-selected")).toBe("true");

    const search = screen.getByRole("textbox", { name: "Search records and navigation" });
    await user.type(search, "Medications");
    await user.click(document.querySelector(".search-results button")!);
    expect(await screen.findByRole("heading", { name: "Medications", level: 1 })).toBeTruthy();

    await user.click(screen.getByRole("button", { name: /CALL AMBULANCE/ }));
    expect(await screen.findByRole("dialog", { name: "Emergency assistance" })).toBeTruthy();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Emergency assistance" })).toBeNull());
  });

  it("runs a guided journey and advances its next-stop control", async () => {
    const user = userEvent.setup();
    render(<Medvita />);
    await screen.findByRole("heading", { name: "Your health, at a glance" });
    await user.click(screen.getByRole("button", { name: /Explore the guided demo/ }));
    await user.click(screen.getAllByRole("button", { name: /Start guided demo/ })[0]);
    expect(await screen.findByRole("heading", { name: "Child Health", level: 1 })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: /Next stop/ }));
    expect(await screen.findByRole("heading", { name: "My Health Profile", level: 1 })).toBeTruthy();
  });

  it("opens and closes the mobile navigation with an accurate accessible state", async () => {
    const user = userEvent.setup();
    window.matchMedia = vi.fn().mockReturnValue({
      matches: true,
      media: "(max-width: 700px)",
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    });
    const { container } = render(<Medvita />);
    const openButton = await screen.findByRole("button", { name: "Open navigation" });
    await user.click(openButton);
    const toggle = container.querySelector<HTMLButtonElement>(".mobile-menu")!;
    expect(toggle.getAttribute("aria-label")).toBe("Close navigation");
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(container.querySelector(".sidebar")?.classList.contains("open")).toBe(true);
    await user.click(toggle);
    expect(toggle.getAttribute("aria-label")).toBe("Open navigation");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");

    await user.click(toggle);
    expect(container.querySelector(".sidebar")?.classList.contains("open")).toBe(true);
    await user.click(screen.getByRole("button", { name: "Close navigation drawer" }));
    expect(container.querySelector(".sidebar")?.classList.contains("open")).toBe(false);
  });

  it("omits menstrual cycle quick-log from adolescent boy and logs simulated emergency caregiver alerts", async () => {
    const user = userEvent.setup();
    render(<Medvita />);
    const navigation = await screen.findByRole("navigation", { name: "Main navigation" });

    await user.click(screen.getByRole("button", { name: "Currently caring for Rajesh Sharma" }));
    await user.click(within(screen.getByRole("listbox", { name: "Family members" })).getByRole("option", { name: /Kabir Nair/ }));
    await user.click(within(navigation).getByRole("button", { name: "Adolescent Health" }));
    expect(screen.queryByRole("button", { name: "Menstrual cycle" })).toBeNull();

    await user.click(within(navigation).getByRole("button", { name: "Emergency Assistance" }));
    await user.click(screen.getByRole("button", { name: "Simulate caregiver notification" }));
    expect(await screen.findAllByText("Caregivers notified (simulation only)")).toHaveLength(2);

    await user.click(within(navigation).getByRole("button", { name: "Caregiver Management" }));
    await user.click(screen.getByRole("button", { name: "Add care task" }));
    const dialog = await screen.findByRole("dialog", { name: "Add task" });
    await user.type(within(dialog).getByLabelText("Care task *"), "Sleep");
    await user.type(within(dialog).getByLabelText("Assigned caregiver *"), "Kavya Sharma");
    await user.click(within(dialog).getByRole("button", { name: "Save record" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("opens observation editing in an opaque dialog and saves edited details", async () => {
    const user = userEvent.setup();
    render(<Medvita />);
    await screen.findByRole("heading", { name: "Your health, at a glance" });
    const navigation = screen.getByRole("navigation", { name: "Main navigation" });
    await user.click(within(navigation).getByRole("button", { name: "Analytics & Reports" }));
    await user.click((await screen.findAllByRole("button", { name: "Edit Blood pressure" }))[0]);

    const dialog = await screen.findByRole("dialog", { name: "Edit observation" });
    expect(dialog.classList.contains("demo-dialog")).toBe(true);
    expect(dialog.querySelector(".form-grid")).toBeTruthy();
    await user.clear(within(dialog).getByLabelText("Value or observation *"));
    await user.type(within(dialog).getByLabelText("Value or observation *"), "128/80");
    await user.click(within(dialog).getByRole("button", { name: "Save record" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem("medvita-frontend-demo-v1") ?? "{}");
      expect(saved.entries.some((entry: { title: string; value: string }) => entry.title === "Blood pressure" && entry.value === "128/80")).toBe(true);
    });
  });

  it("supports overview care pulse strip, task quick-complete, orbit pause toggle, slash search, and keyboard chart scrubbing", async () => {
    const user = userEvent.setup();
    const { container } = render(<Medvita />);
    await screen.findByRole("heading", { name: "Your health, at a glance" });

    expect(screen.getByRole("region", { name: "Today's care summary" })).toBeTruthy();

    const pauseBtn = screen.getByRole("button", { name: "Pause care circle animation" });
    await user.click(pauseBtn);
    expect(screen.getByRole("button", { name: "Resume care circle animation" })).toBeTruthy();

    const taskCheckboxes = screen.getAllByRole("button", { name: /^Mark .* completed$/ });
    expect(taskCheckboxes.length).toBeGreaterThan(0);
    await user.click(taskCheckboxes[0]);
    await waitFor(() => expect(screen.queryAllByRole("button", { name: /^Mark .* completed$/ }).length).toBeLessThan(taskCheckboxes.length));

    await user.keyboard("/");
    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Search records and navigation" }));

    await user.click(within(screen.getByRole("navigation", { name: "Main navigation" })).getByRole("button", { name: "Analytics & Reports" }));
    expect(await screen.findByText("Avg systolic")).toBeTruthy();
    const chartSvg = container.querySelector<SVGSVGElement>(".interactive-chart-svg");
    expect(chartSvg).toBeTruthy();
    chartSvg!.focus();
    await user.keyboard("{Home}{ArrowRight}");
    expect(screen.getByText("Selected Point")).toBeTruthy();
  });

  it("completes the 4-step customer onboarding demo, launches the registered patient workspace, enforces Free gate, and activates Family Plus checkout", async () => {
    const user = userEvent.setup();
    render(<Medvita />);
    await screen.findByRole("heading", { name: "Your health, at a glance" });

    await user.click(screen.getByRole("button", { name: /Customer Onboarding Demo/ }));
    expect(await screen.findByRole("dialog", { name: /Step 1: Account Setup/ })).toBeTruthy();

    await user.click(screen.getByRole("button", { name: /Auto-fill sample customer/ }));
    await user.click(screen.getByRole("button", { name: /Continue to Health Profile Intake/ }));

    expect(await screen.findByRole("dialog", { name: /Step 2: Patient Health Registration/ })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: /Pre-fill elderly parent sample/ }));
    await user.click(screen.getByRole("button", { name: /Create Profile & Launch Workspace/ }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(await screen.findByText(/Viewing newly registered profile: Harish Kulkarni/)).toBeTruthy();

    await user.click(screen.getByRole("button", { name: /Add Family Member/ }));
    expect(await screen.findByRole("dialog", { name: /Unlock Multi-Member Family/ })).toBeTruthy();

    await user.click(screen.getByRole("button", { name: /Select Family Plus/ }));
    expect(await screen.findByRole("dialog", { name: /MEDVITA Payment Checkout/ })).toBeTruthy();

    await user.click(screen.getByRole("button", { name: /Pay ₹1,999 \(Sandbox\)/ }));
    expect(await screen.findByText(/Subscription Activated: Family Plus/)).toBeTruthy();

    await user.click(screen.getByRole("button", { name: /Launch Unlocked Family Workspace/ }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByText(/Family Plus \(1\/6 slots\)/)).toBeTruthy();
  });

  it("renders uploaded image, text, and PDF previews cleanly without CSP-blocked data iframes", () => {
    const createObjectURL = vi.fn(() => "blob:http://localhost/demo-pdf");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", { ...URL, createObjectURL, revokeObjectURL });

    const { rerender, container } = render(
      <DemoFilePreview
        file="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="
        mime="image/png"
        title="lab-scan.png"
      />,
    );
    const img = screen.getByRole("img", { name: "Preview of lab-scan.png" }) as HTMLImageElement;
    expect(img.src).toContain("data:image/png");
    expect(container.querySelector("iframe")).toBeNull();

    rerender(
      <DemoFilePreview
        file={`data:text/plain;base64,${btoa("Sample lab summary 112 mg/dL")}`}
        mime="text/plain"
        title="notes.txt"
      />,
    );
    expect(screen.getByText("Sample lab summary 112 mg/dL")).toBeTruthy();
    expect(container.querySelector("iframe")).toBeNull();

    rerender(
      <DemoFilePreview
        file={`data:application/pdf;base64,${btoa("%PDF-1.4")}`}
        mime="application/pdf"
        title="report.pdf"
      />,
    );
    const pdfFrame = screen.getByTitle("PDF preview of report.pdf") as HTMLIFrameElement;
    expect(pdfFrame.src).toBe("blob:http://localhost/demo-pdf");
    vi.unstubAllGlobals();
  });
});
