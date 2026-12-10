"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Copy,
  FileSpreadsheet,
  MessageCircle,
  Pill,
  QrCode,
  Send,
  ShieldCheck,
  Sparkles,
  Store,
} from "lucide-react";
import { Panel, Badge } from "./ui";
import { TODAY, uid, type Entry, type Patient } from "@/lib/demo/data";
import { medicationActive } from "@/lib/demo/selectors";

/**
 * Deterministic decorative QR matrix visual for Clinic B2B2C trial passes (zero external scripts/network).
 */
export function ClinicQrGraphic({ code }: { code: string }) {
  const cells: Array<{ x: number; y: number }> = [];
  let hash = 2166136261;
  for (let i = 0; i < code.length; i++) {
    hash ^= code.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const size = 11;
  const isFinder = (r: number, c: number) =>
    (r < 4 && c < 4) || (r < 4 && c >= size - 4) || (r >= size - 4 && c < 4);

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (isFinder(r, c)) {
        const edge =
          r === 0 ||
          c === 0 ||
          r === size - 1 ||
          c === size - 1 ||
          r === 3 ||
          c === 3 ||
          r === size - 4 ||
          c === size - 4;
        const center =
          (r === 1 && c === 1) ||
          (r === 1 && c === size - 2) ||
          (r === size - 2 && c === 1);
        if (edge || center) cells.push({ x: c * 8, y: r * 8 });
      } else if (((hash >> ((r * size + c) % 24)) & 1) === 1 || (r + c) % 3 === 0) {
        cells.push({ x: c * 8, y: r * 8 });
      }
    }
  }

  return (
    <svg
      width="88"
      height="88"
      viewBox="0 0 88 88"
      role="img"
      aria-label={`Clinic pass QR pattern for code ${code}`}
      className="clinic-qr-svg"
    >
      <rect width="88" height="88" rx="8" fill="#ffffff" />
      <g fill="#0c4c47">
        {cells.map((cell, idx) => (
          <rect key={idx} x={cell.x + 2} y={cell.y + 2} width="6" height="6" rx="1" />
        ))}
      </g>
    </svg>
  );
}

export function GuardianWhatsAppDigestPanel({
  patient,
  caregivers,
  meds,
  pendingTasksCount,
  takenCount,
  scheduledCount,
  latestBp,
  onSimulateReplyTaken,
  toast,
}: {
  patient: Patient;
  caregivers: Entry[];
  meds: Entry[];
  pendingTasksCount: number;
  takenCount: number;
  scheduledCount: number;
  latestBp: string;
  onSimulateReplyTaken: (med: Entry, time: string) => void;
  toast: (msg: string) => void;
}) {
  const [digestEnabled, setDigestEnabled] = useState(true);
  const [nudgeOpen, setNudgeOpen] = useState(false);
  const [replySimulated, setReplySimulated] = useState(false);

  const primaryCaregiver = caregivers[0];
  const recipientLabel = primaryCaregiver
    ? `${primaryCaregiver.title}${primaryCaregiver.phone ? ` (${primaryCaregiver.phone})` : ""}`
    : patient.contact;
  const activeMed = meds.find((m) => medicationActive(m)) ?? meds[0];
  const firstSlot = (activeMed?.time || "08:00").split(",")[0]?.trim() || "08:00";

  const digestText = [
    `MEDVITA 21:00 Daily Guardian Digest (${TODAY})`,
    `Profile: ${patient.name} (${patient.age})`,
    `Caregiver recipient: ${recipientLabel}`,
    `Medicines today: ${takenCount}/${scheduledCount} logged`,
    `Latest blood pressure: ${latestBp}`,
    `Open care tasks: ${pendingTasksCount}`,
    "Adolescent private records & unverified notes remain excluded. Sandbox preview only.",
  ].join("\n");

  async function handleCopyDigest() {
    try {
      await navigator.clipboard?.writeText(digestText);
      toast("Guardian digest copied for WhatsApp or caregiver messaging.");
    } catch {
      toast("Digest prepared — copy text from the preview card.");
    }
  }

  return (
    <Panel
      title="Daily Guardian Care Digest (WhatsApp Preview)"
      subtitle="NRI & multi-city family peace-of-mind loop"
      action={
        <button
          type="button"
          className="text-button"
          aria-pressed={digestEnabled}
          onClick={() => {
            const next = !digestEnabled;
            setDigestEnabled(next);
            toast(
              next
                ? "Daily 21:00 Guardian Digest enabled in demo."
                : "Daily 21:00 Guardian Digest paused in demo.",
            );
          }}
        >
          {digestEnabled ? "21:00 Digest: On" : "21:00 Digest: Paused"}
        </button>
      }
    >
      <div className="shark-feature-card">
        <div className="shark-feature-meta">
          <Badge tone="green">
            <MessageCircle size={12} /> Automated WhatsApp Loop (Roadmap)
          </Badge>
          <span className="muted">Recipient: {recipientLabel}</span>
        </div>

        <div className="whatsapp-preview-bubble">
          <strong>21:00 IST Guardian Summary · {patient.name}</strong>
          <p>
            Medicines logged: <strong>{takenCount}/{scheduledCount}</strong> · Latest BP:{" "}
            <strong>{latestBp}</strong> · Open tasks: <strong>{pendingTasksCount}</strong>.
          </p>
          {nudgeOpen && (
            <div className="whatsapp-nudge-thread">
              <span>
                <strong>Bot prompt:</strong>{" "}
                {activeMed ? (
                  <>
                    Did {patient.name.split(" ")[0]} take{" "}
                    <em>
                      {activeMed.title} {activeMed.strength}
                    </em>{" "}
                    ({firstSlot})? Reply <code>1</code> Taken · <code>2</code> Skipped
                  </>
                ) : (
                  <>
                    Daily check-in for {patient.name.split(" ")[0]}: any new symptoms or hydration
                    notes today? Reply <code>1</code> All steady · <code>2</code> Follow up
                  </>
                )}
              </span>
              {replySimulated ? (
                <div className="whatsapp-reply-done">
                  <CheckCircle2 size={14} /> Caregiver replied{" "}
                  <strong>{activeMed ? "1 (Taken)" : "1 (All steady)"}</strong> —{" "}
                  {activeMed
                    ? "dose logged in timeline without opening the app."
                    : "daily check-in confirmed."}
                </div>
              ) : (
                <button
                  type="button"
                  className="primary"
                  onClick={() => {
                    if (activeMed) {
                      onSimulateReplyTaken(activeMed, firstSlot);
                    } else {
                      toast(`Simulated caregiver WhatsApp check-in confirmed for ${patient.name}.`);
                    }
                    setReplySimulated(true);
                  }}
                >
                  {activeMed ? "Simulate Reply: 1 (Taken)" : "Simulate Reply: 1 (All steady)"}
                </button>
              )}
            </div>
          )}
        </div>

        <div className="chip-wrap">
          <button
            type="button"
            className="primary"
            onClick={() => {
              setNudgeOpen(true);
              setReplySimulated(false);
            }}
          >
            <Send size={14} /> Send Sample WhatsApp Nudge
          </button>
          <button type="button" onClick={() => void handleCopyDigest()}>
            <Copy size={14} /> Copy Digest for WhatsApp
          </button>
        </div>
        <small className="muted">
          Honest disclosure: Live WhatsApp Business API webhook integration is scheduled post-launch;
          this preview simulates caregiver quick-reply adherence inside the browser demo.
        </small>
      </div>
    </Panel>
  );
}

export function DoctorClinicPassPanel({
  patient,
  toast,
}: {
  patient: Patient;
  toast: (msg: string) => void;
}) {
  const [issuedCount, setIssuedCount] = useState(12);
  const [issuedForPatient, setIssuedForPatient] = useState(false);
  const clinicCode = "MEDVITACLINIC14";
  const sharePath = `/account/billing?code=${clinicCode}`;

  async function copyPatientHandoff() {
    const msg = `Hi ${patient.name}, your doctor (${patient.doctor}) shared a 14-day MEDVITA Family Plus pass. Redeem code ${clinicCode} at ${sharePath} to organize medications, lab PDFs, and caregiver tasks.`;
    try {
      await navigator.clipboard?.writeText(msg);
      toast("Patient clinic pass message copied.");
    } catch {
      toast(`Share code ${clinicCode} with the patient.`);
    }
  }

  return (
    <Panel
      title="Clinic B2B2C · Patient 14-Day Family Plus QR Pass"
      subtitle="Low-CAC patient acquisition directly from OPD consultations"
    >
      <div className="clinic-pass-shell">
        <ClinicQrGraphic code={clinicCode} />
        <div className="clinic-pass-copy">
          <div className="shark-feature-meta">
            <Badge tone="teal">
              <QrCode size={12} /> Code: {clinicCode}
            </Badge>
            <Badge tone="grey">{issuedCount} passes issued this month</Badge>
          </div>
          <p>
            Give outgoing patients a <strong>14-day Family Plus trial</strong> to bring medicines,
            follow-up dates, and family caregivers onto MEDVITA—dropping customer acquisition cost
            to ~₹150 vs ₹1,200 paid B2C ads.
          </p>
          <div className="chip-wrap">
            <button
              type="button"
              className="primary"
              onClick={() => {
                if (!issuedForPatient) setIssuedCount((c) => c + 1);
                setIssuedForPatient(true);
                toast(`Issued 14-day Family Plus QR pass (${clinicCode}) for ${patient.name}.`);
              }}
            >
              <Sparkles size={14} />{" "}
              {issuedForPatient ? "Pass Issued for Patient" : "Issue 14-Day QR Trial Pass"}
            </button>
            <button type="button" onClick={() => void copyPatientHandoff()}>
              <Copy size={14} /> Copy WhatsApp Handoff
            </button>
          </div>
          {issuedForPatient && (
            <small className="clinic-pass-confirmed">
              <CheckCircle2 size={13} /> Pass active for {patient.name} · Redemption route:{" "}
              <code>{sharePath}</code>
            </small>
          )}
        </div>
      </div>
    </Panel>
  );
}

export function LabPdfParserPanel({
  patient,
  onConfirmSaveVital,
  toast,
}: {
  patient: Patient;
  onConfirmSaveVital: (entry: Entry) => void;
  toast: (msg: string) => void;
}) {
  const [parsedOpen, setParsedOpen] = useState(false);
  const [savedMetric, setSavedMetric] = useState(false);

  const isPediatric = patient.stage === "Infant" || patient.stage === "Child";

  function handleConfirmLog() {
    if (isPediatric) {
      onConfirmSaveVital({
        id: uid(),
        patient: patient.id,
        category: "observation",
        title: "Temperature",
        date: TODAY,
        value: "36.8",
        unit: "°C",
        status: "Reviewed lab / clinic sheet",
        source: "Parsed report preview",
        notes: "Manually confirmed from sample clinic PDF format.",
      });
    } else {
      onConfirmSaveVital({
        id: uid(),
        patient: patient.id,
        category: "observation",
        title: "Blood glucose",
        date: TODAY,
        value: "112",
        unit: "mg/dL",
        status: "Fasting (Lab PDF confirmed)",
        source: "Parsed report preview",
        notes: "Manually confirmed from Thyrocare / Lal PathLabs / 1mg format preview.",
      });
    }
    setSavedMetric(true);
    toast("Confirmed value added to Analytics & Reports.");
  }

  return (
    <Panel
      title="Smart Lab PDF Parser & ABDM / ABHA Interoperability"
      subtitle="Eliminating manual logging fatigue with human-in-the-loop verification"
      action={
        <Badge tone="grey">
          <ShieldCheck size={12} /> ABHA Phase 2 Ready
        </Badge>
      }
    >
      <div className="shark-feature-card">
        <p>
          Standard Indian lab formats (<strong>Thyrocare</strong>, <strong>Dr. Lal PathLabs</strong>,{" "}
          <strong>Tata 1mg</strong>, <strong>Apollo</strong>) extract candidate metrics for{" "}
          <strong>{patient.name}</strong> into structured trends after patient confirmation.
        </p>
        <div className="chip-wrap">
          <button
            type="button"
            className="primary"
            onClick={() => {
              setParsedOpen(true);
              setSavedMetric(false);
            }}
          >
            <FileSpreadsheet size={14} /> Preview Auto-Parsed Lab PDF
          </button>
        </div>

        {parsedOpen && (
          <div className="lab-parser-preview">
            <div className="lab-parser-grid">
              {isPediatric ? (
                <>
                  <div>
                    <small>Clinic Sheet Body Temp</small>
                    <strong>36.8 °C</strong>
                  </div>
                  <div>
                    <small>Hemoglobin (CBC)</small>
                    <strong>11.4 g/dL</strong>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <small>Fasting Blood Glucose</small>
                    <strong>112 mg/dL</strong>
                  </div>
                  <div>
                    <small>HbA1c (HPLC)</small>
                    <strong>6.4 %</strong>
                  </div>
                  <div>
                    <small>Total Cholesterol</small>
                    <strong>184 mg/dL</strong>
                  </div>
                </>
              )}
            </div>
            <div className="lab-parser-actions">
              <button
                type="button"
                className="primary"
                disabled={savedMetric}
                onClick={handleConfirmLog}
              >
                {savedMetric
                  ? "Confirmed & Added to Analytics"
                  : isPediatric
                    ? "Confirm & Log 36.8 °C to Analytics"
                    : "Confirm & Log 112 mg/dL to Analytics"}
              </button>
              <small className="muted">
                Preview uses sample extracted fields; real client-side PDF/Tesseract OCR runs in the
                signed-in `/account` vault.
              </small>
            </div>
          </div>
        )}
      </div>
    </Panel>
  );
}

export function PartnerLtvRefillPanel({
  patient,
  medsCount,
  toast,
}: {
  patient: Patient;
  medsCount: number;
  toast: (msg: string) => void;
}) {
  const [partnerRequested, setPartnerRequested] = useState<string | null>(null);

  return (
    <Panel
      title="Refill & Home Lab Convenience (Partner Affiliate Preview)"
      subtitle="Expanding household LTV alongside subscriptions without changing prescriptions"
      action={
        <Badge tone="teal">
          <Store size={12} /> LTV Multiplier
        </Badge>
      }
    >
      <div className="shark-feature-card">
        <p>
          <strong>{medsCount} medicine record(s)</strong> active for {patient.name}. Caregivers can
          check licensed partner pharmacies for exact-match prescription refills or home lab sample
          pickup (estimated ₹120–₹250 partner affiliate fee per order).
        </p>
        <div className="chip-wrap">
          <button
            type="button"
            onClick={() => {
              setPartnerRequested("pharmacy");
              toast("Opened Pharmacy Refill partner preview (non-prescribing affiliate flow).");
            }}
          >
            <Pill size={14} /> Check Partner Refill Options
          </button>
          <button
            type="button"
            onClick={() => {
              setPartnerRequested("lab");
              toast("Opened Home Lab Pickup partner preview.");
            }}
          >
            <FileSpreadsheet size={14} /> Book Home Lab Sample Pickup
          </button>
        </div>
        {partnerRequested && (
          <div className="partner-affiliate-preview" role="status">
            <CheckCircle2 size={15} />
            <div>
              <strong>
                {partnerRequested === "pharmacy"
                  ? "Partner Pharmacy Hand-off Ready (Sandbox Preview)"
                  : "Partner Home Diagnostics Slot Ready (Sandbox Preview)"}
              </strong>
              <p>
                No medication dosage, substitute, or diagnostic recommendation is made. Orders
                redirect to licensed pharmacy/diagnostic partners only with explicit caregiver
                approval.
              </p>
            </div>
          </div>
        )}
      </div>
    </Panel>
  );
}
