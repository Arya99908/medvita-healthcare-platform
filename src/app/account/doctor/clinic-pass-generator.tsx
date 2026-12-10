"use client";

import { useState } from "react";
import { Check, Copy, QrCode, ShieldCheck } from "lucide-react";
import { ClinicQrGraphic } from "@/components/demo/shark-tank-panels";

export default function ClinicPassGenerator({
  doctorName,
  verified,
}: {
  doctorName: string | null;
  verified: boolean;
}) {
  const [copiedMode, setCopiedMode] = useState<"code" | "link" | null>(null);
  const clinicCode = "MEDVITACLINIC14";
  const redemptionPath = `/account/billing?code=${clinicCode}`;

  async function copyText(text: string, mode: "code" | "link") {
    try {
      await navigator.clipboard?.writeText(text);
      setCopiedMode(mode);
      setTimeout(() => setCopiedMode(null), 3000);
    } catch {
      setCopiedMode(null);
    }
  }

  return (
    <section className="account-card" aria-labelledby="clinic-pass-title">
      <div className="account-card-heading">
        <div>
          <span className="micro-label">CLINIC B2B2C DISTRIBUTION</span>
          <h2 id="clinic-pass-title">Patient 14-day Family Plus trial pass</h2>
          <p>
            Share this code with patients after a consultation so families can organize medications,
            documents, and caregiver schedules together.
          </p>
        </div>
        <span className="account-card-icon">
          <QrCode size={18} />
        </span>
      </div>

      <div className="clinic-pass-shell">
        <ClinicQrGraphic code={clinicCode} />
        <div className="clinic-pass-copy">
          <div className="clinic-pass-status">
            <strong>Code: {clinicCode}</strong>
            <span>14-day Family Plus trial · 1 redemption per household</span>
          </div>
          {!verified && (
            <p className="timeline-privacy-note">
              <ShieldCheck size={14} /> Trial pass sharing is enabled in preview; verified profile
              status unlocks consented patient records.
            </p>
          )}
          <div className="clinic-pass-actions">
            <button
              type="button"
              className="account-record-link"
              onClick={() => void copyText(clinicCode, "code")}
            >
              {copiedMode === "code" ? <Check size={14} /> : <Copy size={14} />}{" "}
              {copiedMode === "code" ? "Code copied" : "Copy pass code"}
            </button>
            <button
              type="button"
              className="account-record-link"
              onClick={() =>
                void copyText(
                  `${doctorName ? `${doctorName} shared ` : "Redeem "}a 14-day MEDVITA Family Plus pass (${clinicCode}): ${typeof window !== "undefined" ? window.location.origin : ""}${redemptionPath}`,
                  "link",
                )
              }
            >
              {copiedMode === "link" ? <Check size={14} /> : <Copy size={14} />}{" "}
              {copiedMode === "link" ? "Invite copied" : "Copy patient invite"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
