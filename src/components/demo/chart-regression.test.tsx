import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Chart } from "./ui";
import type { Entry } from "@/lib/demo/data";

function obs(id: string, title: string, date: string, value: string, unit = ""): Entry {
  return {
    id,
    patient: "elder",
    category: "observation",
    title,
    date,
    value,
    unit,
    status: "Recorded",
    source: "Test",
  };
}

describe("dashboard Chart scaling, ticks, and alignment", () => {
  afterEach(() => cleanup());

  it("produces unique monotonic Y-axis ticks on sparse count series without duplicates", () => {
    const entries: Entry[] = [
      obs("s1", "Symptom", "2026-11-11", "Mild"),
      obs("s2", "Symptom", "2026-11-18", "Moderate"),
      obs("s3", "Pain", "2026-11-18", "Mild"),
      obs("s4", "Symptom", "2026-11-19", "Mild"),
    ];

    const { container } = render(<Chart entries={entries} kind="Symptom frequency" days={14} />);
    const tickLabels = Array.from(container.querySelectorAll("svg > g > text")).map((n) => n.textContent);
    expect(tickLabels).toEqual(["3", "2", "1", "0"]);

    // Verify proportional time spacing: 11 Nov -> 18 Nov (7 days) > 18 Nov -> 19 Nov (1 day)
    const circles = Array.from(container.querySelectorAll("circle.chart-point"));
    expect(circles).toHaveLength(3);
    const xs = circles.map((c) => Number(c.getAttribute("cx")));
    expect(xs[1] - xs[0]).toBeGreaterThan((xs[2] - xs[1]) * 5);
  });

  it("centers a single-point reading and renders an empty chart frame when no points exist", () => {
    const single: Entry[] = [
      {
        id: "adm-1",
        patient: "elder",
        category: "administration",
        title: "Amlodipine",
        date: "2026-11-20",
        status: "Taken",
        source: "Test",
      },
    ];

    const { container, rerender } = render(<Chart entries={single} kind="Medication adherence" days={14} />);
    const circle = container.querySelector("circle.chart-point");
    expect(circle?.getAttribute("cx")).toBe("326");
    expect(screen.getByText(/Single reading:/i)).toBeTruthy();

    rerender(<Chart entries={[]} kind="Wellness progress" days={14} />);
    expect(screen.getByRole("img", { name: /Empty Wellness progress trend chart/i })).toBeTruthy();
  });
});
