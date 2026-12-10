import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DoctorClinicPassPanel,
  GuardianWhatsAppDigestPanel,
  LabPdfParserPanel,
  PartnerLtvRefillPanel,
} from "./shark-tank-panels";
import ClinicPassGenerator from "@/app/account/doctor/clinic-pass-generator";
import type { Entry, Patient } from "@/lib/demo/data";

const samplePatient: Patient = {
  id: "elder",
  name: "Rajesh Sharma",
  initials: "RS",
  age: "72 years",
  stage: "Elderly",
  dob: "1954-04-10",
  blood: "O+",
  conditions: "Hypertension",
  allergies: "None reported",
  doctor: "Dr. Nisha Rao",
  hospital: "City Care",
  history: "Stable",
  lifestyle: "Balanced",
  contact: "Kavya Sharma (+91 98204 51234)",
};

const sampleMed: Entry = {
  id: "med-1",
  patient: "elder",
  category: "medication",
  title: "Amlodipine",
  strength: "5 mg",
  time: "08:00",
  date: "2026-12-10",
  status: "Active",
  source: "Demo",
};

describe("Shark Tank growth, retention & distribution panels", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("simulates WhatsApp caregiver quick-reply adherence and logs dose honestly", async () => {
    const user = userEvent.setup();
    const onSimulateReplyTaken = vi.fn();
    const toast = vi.fn();
    const prescribedMed: Entry = { ...sampleMed, status: "Prescribed" };

    render(
      <GuardianWhatsAppDigestPanel
        patient={samplePatient}
        caregivers={[{ id: "c-1", patient: "elder", category: "caregiver", title: "Kavya Sharma", phone: "+91 98204 51234", date: "2026-12-10", status: "Active", source: "Demo" }]}
        meds={[prescribedMed]}
        pendingTasksCount={2}
        takenCount={1}
        scheduledCount={2}
        latestBp="138/84"
        onSimulateReplyTaken={onSimulateReplyTaken}
        toast={toast}
      />,
    );

    await user.click(screen.getByRole("button", { name: /Send Sample WhatsApp Nudge/i }));
    await user.click(screen.getByRole("button", { name: /Simulate Reply: 1 \(Taken\)/i }));

    expect(onSimulateReplyTaken).toHaveBeenCalledWith(prescribedMed, "08:00");
    expect(screen.getByText(/dose logged in timeline without opening the app/i)).toBeTruthy();
  });

  it("issues 14-day clinic QR trial passes cleanly in demo and doctor workspace", async () => {
    const user = userEvent.setup();
    const toast = vi.fn();

    render(<DoctorClinicPassPanel patient={samplePatient} toast={toast} />);
    await user.click(screen.getByRole("button", { name: /Issue 14-Day QR Trial Pass/i }));
    expect(screen.getByText(/13 passes issued this month/i)).toBeTruthy();
    expect(toast).toHaveBeenCalled();

    render(<ClinicPassGenerator doctorName="Dr. Nisha Rao" verified />);
    expect(screen.getAllByText(/MEDVITACLINIC14/).length).toBeGreaterThan(0);
  });

  it("previews structured Indian lab PDF metrics and saves only after confirmation", async () => {
    const user = userEvent.setup();
    const onConfirmSaveVital = vi.fn();
    const toast = vi.fn();

    render(<LabPdfParserPanel patient={samplePatient} onConfirmSaveVital={onConfirmSaveVital} toast={toast} />);
    await user.click(screen.getByRole("button", { name: /Preview Auto-Parsed Lab PDF/i }));
    expect(onConfirmSaveVital).not.toHaveBeenCalled();
    expect(screen.getAllByText(/112 mg\/dL/).length).toBeGreaterThan(0);

    await user.click(screen.getByRole("button", { name: /Confirm & Log 112 mg\/dL to Analytics/i }));
    expect(onConfirmSaveVital).toHaveBeenCalledWith(
      expect.objectContaining({
        patient: "elder",
        title: "Blood glucose",
        value: "112",
      }),
    );
  });

  it("displays non-prescribing partner refill affiliate preview cleanly", async () => {
    const user = userEvent.setup();
    const toast = vi.fn();

    render(<PartnerLtvRefillPanel patient={samplePatient} medsCount={2} toast={toast} />);
    await user.click(screen.getByRole("button", { name: /Check Partner Refill Options/i }));
    expect(screen.getByText(/Partner Pharmacy Hand-off Ready/i)).toBeTruthy();
    expect(screen.getByText(/No medication dosage, substitute, or diagnostic recommendation is made/i)).toBeTruthy();
  });
});
