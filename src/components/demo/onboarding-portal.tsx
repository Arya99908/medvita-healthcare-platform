"use client";

import { useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  CreditCard,
  Eye,
  EyeOff,
  Lock,
  Plus,
  QrCode,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
} from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import {
  PLANS,
  PLAN_ORDER,
  FREE_VS_PAID_ROWS,
  formatInr,
  resolvePlanPriceInr,
  type BillingCycle,
  type PlanTier,
} from "@/lib/billing/plans";
import { download, TODAY, uid, type Entry, type Patient } from "@/lib/demo/data";

export type PortalModalMode = "onboarding" | "subscription" | "payment" | "gate";

export type StarterMed = {
  id: string;
  name: string;
  dosage: string;
  morning: boolean;
  afternoon: boolean;
  evening: boolean;
  night: boolean;
};

export type RegisteredPatientBundle = {
  patient: Patient;
  entries: Entry[];
  enableHighContrast: boolean;
  accountHolder: {
    name: string;
    email: string;
    phone: string;
    role: string;
  };
};

function initialsFrom(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return "MV";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function stagePrefix(stage: string): string {
  if (stage === "Infant" || stage === "Child") return "child-reg";
  if (stage === "Adolescent" || stage === "Adolescent boy") return "teen-reg";
  if (stage === "Adult") return "adult-reg";
  return "elder-reg";
}

function passwordStrength(pw: string): { label: string; tone: string } {
  if (pw.length < 6) return { label: "Too short (min 6 chars)", tone: "weak" };
  const score =
    (/[A-Z]/.test(pw) ? 1 : 0) +
    (/[0-9]/.test(pw) ? 1 : 0) +
    (/[^A-Za-z0-9]/.test(pw) ? 1 : 0) +
    (pw.length >= 10 ? 1 : 0);
  if (score >= 3) return { label: "Strong", tone: "strong" };
  if (score >= 2) return { label: "Good", tone: "good" };
  return { label: "Fair", tone: "weak" };
}

const CONDITION_CHIPS = [
  "Hypertension",
  "Type 2 diabetes",
  "Asthma",
  "Thyroid care",
  "Heart condition",
  "Arthritis",
  "None",
];

const ALLERGY_CHIPS = [
  "None reported",
  "Penicillin",
  "Sulfonamides",
  "Peanuts",
  "Lactose",
];

export function OnboardingPortalDialog({
  open,
  mode,
  activePlan,
  activeCycle,
  onModeChange,
  onClose,
  onCompleteRegistration,
  onActivateSubscription,
  onSetHighContrast,
}: {
  open: boolean;
  mode: PortalModalMode;
  activePlan: PlanTier;
  activeCycle: BillingCycle;
  onModeChange: (m: PortalModalMode) => void;
  onClose: () => void;
  onCompleteRegistration: (bundle: RegisteredPatientBundle) => void;
  onActivateSubscription: (
    tier: PlanTier,
    cycle: BillingCycle,
    txnId: string,
    method: string,
  ) => void;
  onSetHighContrast: (enabled: boolean) => void;
}) {
  // Step 1: Household Account Registration
  const [step, setStep] = useState<1 | 2>(1);
  const [acctName, setAcctName] = useState("");
  const [acctEmail, setAcctEmail] = useState("");
  const [acctPhone, setAcctPhone] = useState("");
  const [otpVerified, setOtpVerified] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [careRole, setCareRole] = useState("Caring for elderly parents");
  const [dpdpConsent, setDpdpConsent] = useState(false);
  const [step1Error, setStep1Error] = useState("");

  // Step 2: Patient / Elderly Health Intake
  const [patientName, setPatientName] = useState("");
  const [relationship, setRelationship] = useState("Father");
  const [ageYears, setAgeYears] = useState("74");
  const [dob, setDob] = useState("1952-08-14");
  const [sex, setSex] = useState("Male");
  const [lifeStage, setLifeStage] = useState("Elderly");
  const [bloodGroup, setBloodGroup] = useState("B+");
  const [heightCm, setHeightCm] = useState("168");
  const [weightKg, setWeightKg] = useState("69");
  const [patientPhone, setPatientPhone] = useState("");
  const [caregiverName, setCaregiverName] = useState("");
  const [caregiverPhone, setCaregiverPhone] = useState("");
  const [emergencyContactName, setEmergencyContactName] = useState("");
  const [emergencyPhone, setEmergencyPhone] = useState("");
  const [doctorName, setDoctorName] = useState("Dr. Anjali Deshmukh · Geriatrics");
  const [hospitalName, setHospitalName] = useState("City Care Medical Centre");
  const [selectedConditions, setSelectedConditions] = useState<string[]>(["Hypertension"]);
  const [customCondition, setCustomCondition] = useState("");
  const [selectedAllergies, setSelectedAllergies] = useState<string[]>(["None reported"]);
  const [bpSystolic, setBpSystolic] = useState("142");
  const [bpDiastolic, setBpDiastolic] = useState("84");
  const [bloodGlucose, setBloodGlucose] = useState("146");
  const [mobility, setMobility] = useState("Assisted walking (cane)");
  const [cognitiveSupport, setCognitiveSupport] = useState(true);
  const [dietary, setDietary] = useState("Low-sodium diabetic home diet");
  const [teenPrivacyShield, setTeenPrivacyShield] = useState(true);
  const [enableHighContrast, setEnableHighContrast] = useState(false);
  const [starterMeds, setStarterMeds] = useState<StarterMed[]>([
    {
      id: "med-1",
      name: "Amlodipine",
      dosage: "5 mg",
      morning: true,
      afternoon: false,
      evening: false,
      night: false,
    },
  ]);
  const [newMedName, setNewMedName] = useState("");
  const [newMedDosage, setNewMedDosage] = useState("");
  const [step2Error, setStep2Error] = useState("");

  // Step 4: Subscription Portal & Checkout
  const [selectedTier, setSelectedTier] = useState<PlanTier>(
    activePlan === "free" ? "family_plus" : activePlan,
  );
  const [billingCycle, setBillingCycle] = useState<BillingCycle>(activeCycle);
  const [paymentMethod, setPaymentMethod] = useState<"upi" | "card" | "netbanking">("upi");
  const [upiId, setUpiId] = useState("rohan.k@okicici");
  const [bankName, setBankName] = useState("HDFC Bank");
  const [paying, setPaying] = useState(false);
  const [receipt, setReceipt] = useState<{
    txnId: string;
    tier: PlanTier;
    cycle: BillingCycle;
    amountInr: number;
    method: string;
    timestamp: string;
  } | null>(null);

  if (!open) return null;

  const hNum = Number(heightCm);
  const wNum = Number(weightKg);
  const bmi =
    Number.isFinite(hNum) && hNum > 40 && Number.isFinite(wNum) && wNum > 2
      ? (wNum / ((hNum / 100) * (hNum / 100))).toFixed(1)
      : null;

  function autofillStep1() {
    setAcctName("Rohan Kulkarni");
    setAcctEmail("rohan.kulkarni@example.in");
    setAcctPhone("+91 98204 51234");
    setOtpVerified(true);
    setPassword("MedVita@2026");
    setConfirmPassword("MedVita@2026");
    setCareRole("Caring for elderly parents");
    setDpdpConsent(true);
    setStep1Error("");
  }

  function autofillElderlyIntake() {
    setPatientName("Harish Kulkarni");
    setRelationship("Father");
    setAgeYears("74");
    setDob("1952-08-14");
    setSex("Male");
    setLifeStage("Elderly");
    setBloodGroup("B+");
    setHeightCm("168");
    setWeightKg("69");
    setPatientPhone("+91 98204 59001");
    setCaregiverName(acctName.trim() || "Rohan Kulkarni");
    setCaregiverPhone(acctPhone.trim() || "+91 98204 51234");
    setEmergencyContactName("Sunita Kulkarni");
    setEmergencyPhone("+91 98204 59002");
    setDoctorName("Dr. Anjali Deshmukh · Geriatrics");
    setHospitalName("City Care Medical Centre, Bengaluru");
    setSelectedConditions(["Hypertension", "Type 2 diabetes"]);
    setSelectedAllergies(["Sulfonamides"]);
    setBpSystolic("146");
    setBpDiastolic("86");
    setBloodGlucose("148");
    setMobility("Assisted walking (cane)");
    setCognitiveSupport(true);
    setDietary("Low-sodium balanced diabetic diet");
    setStarterMeds([
      {
        id: "m-1",
        name: "Metformin",
        dosage: "500 mg",
        morning: true,
        afternoon: false,
        evening: false,
        night: true,
      },
      {
        id: "m-2",
        name: "Amlodipine",
        dosage: "5 mg",
        morning: true,
        afternoon: false,
        evening: false,
        night: false,
      },
    ]);
    setStep2Error("");
  }

  function handleStep1Submit(e: FormEvent) {
    e.preventDefault();
    if (acctName.trim().length < 2) {
      setStep1Error("Enter the account holder's full name.");
      return;
    }
    if (!acctEmail.includes("@")) {
      setStep1Error("Enter a valid email address.");
      return;
    }
    if (acctPhone.replace(/\D/g, "").length < 10) {
      setStep1Error("Enter a valid 10-digit phone number.");
      return;
    }
    if (password.length < 6) {
      setStep1Error("Enter a sample password with at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setStep1Error("Password and confirmation do not match.");
      return;
    }
    if (!dpdpConsent) {
      setStep1Error("Confirm DPDP privacy & non-diagnostic demonstration consent.");
      return;
    }
    setStep1Error("");
    if (!caregiverName.trim()) setCaregiverName(acctName.trim());
    if (!caregiverPhone.trim()) setCaregiverPhone(acctPhone.trim());
    setStep(2);
  }

  function toggleChip(list: string[], value: string, setter: (v: string[]) => void) {
    if (value === "None" || value === "None reported") {
      setter([value]);
      return;
    }
    const clean = list.filter((x) => x !== "None" && x !== "None reported");
    if (clean.includes(value)) {
      const next = clean.filter((x) => x !== value);
      setter(next.length ? next : []);
    } else {
      setter([...clean, value]);
    }
  }

  function handleStep2Submit(e: FormEvent) {
    e.preventDefault();
    if (patientName.trim().length < 2) {
      setStep2Error("Enter the patient's full name.");
      return;
    }
    if (patientPhone.replace(/\D/g, "").length < 10) {
      setStep2Error("Enter the patient's phone number.");
      return;
    }
    if (caregiverName.trim().length < 2 || caregiverPhone.replace(/\D/g, "").length < 10) {
      setStep2Error("Enter the primary caretaker's name and phone number.");
      return;
    }
    setStep2Error("");

    const slug = patientName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 14);
    const id = `${stagePrefix(lifeStage)}-${slug || "patient"}-${Date.now().toString().slice(-4)}`;

    const conditionsList = [
      ...selectedConditions.filter((c) => c !== "None"),
      ...(customCondition.trim() ? [customCondition.trim()] : []),
    ];
    const conditionsText = conditionsList.length ? conditionsList.join(", ") : "No chronic conditions reported";
    const allergiesText = selectedAllergies.length ? selectedAllergies.join(", ") : "None reported";
    const ageDisplay = ageYears.trim()
      ? `${ageYears.trim()} ${lifeStage === "Infant" ? "months" : "years"}`
      : "Age not entered";

    const patient: Patient = {
      id,
      name: patientName.trim(),
      initials: initialsFrom(patientName),
      age: ageDisplay,
      stage: lifeStage,
      dob: dob || "1960-01-01",
      blood: bloodGroup === "Not verified" ? "Not verified" : `${bloodGroup} · user-entered onboarding`,
      conditions: conditionsText,
      allergies: allergiesText,
      doctor: doctorName.trim() || "Doctor not yet assigned",
      hospital: hospitalName.trim() || "Preferred hospital pending",
      history: `Registered via MEDVITA Onboarding (${relationship}). Mobility: ${mobility}. ${cognitiveSupport ? "Caregiver medication check-off active." : "Independent medication routine."}`,
      lifestyle: `${dietary}${bmi ? ` · Baseline BMI ${bmi}` : ""}`,
      contact: `${caregiverName.trim()} (${caregiverPhone.trim()})`,
      phone: patientPhone.trim(),
      caregiverName: caregiverName.trim(),
      caregiverPhone: caregiverPhone.trim(),
      emergencyContact: emergencyContactName.trim()
        ? `${emergencyContactName.trim()} (${emergencyPhone.trim() || "Phone pending"})`
        : undefined,
      mobility,
      dietary,
      heightCm,
      weightKg,
      privateTeenShield: lifeStage.startsWith("Adolescent") ? teenPrivacyShield : false,
    };

    const entries: Entry[] = [];
    const sysNum = Number(bpSystolic);
    const diaNum = Number(bpDiastolic);
    if (Number.isFinite(sysNum) && sysNum > 50 && Number.isFinite(diaNum) && diaNum > 30) {
      entries.push({
        id: uid(),
        patient: id,
        category: "observation",
        title: "Blood pressure",
        date: TODAY,
        value: `${sysNum}/${diaNum}`,
        unit: "mmHg",
        status: "Onboarding baseline",
        source: "Registered during intake",
        notes: "Initial baseline blood pressure entered during onboarding.",
      });
    }
    const gluNum = Number(bloodGlucose);
    if (Number.isFinite(gluNum) && gluNum > 20) {
      entries.push({
        id: uid(),
        patient: id,
        category: "observation",
        title: "Blood glucose",
        date: TODAY,
        value: String(gluNum),
        unit: "mg/dL",
        status: "Onboarding baseline",
        source: "Registered during intake",
        notes: "Initial baseline blood glucose entered during onboarding.",
      });
    }
    if (Number.isFinite(wNum) && wNum > 2) {
      entries.push({
        id: uid(),
        patient: id,
        category: "observation",
        title: "Weight",
        date: TODAY,
        value: String(wNum),
        unit: "kg",
        status: "Onboarding baseline",
        source: "Registered during intake",
        notes: bmi ? `Height ${heightCm} cm · Calculated BMI ${bmi} (non-diagnostic)` : "",
      });
    }

    for (const m of starterMeds) {
      if (!m.name.trim()) continue;
      entries.push({
        id: uid(),
        patient: id,
        category: "medication",
        title: m.name.trim(),
        strength: m.dosage.trim() || "As prescribed",
        dosage: m.dosage.trim() || "As prescribed",
        frequency: "Daily",
        start: TODAY,
        end: "",
        doctor: patient.doctor,
        instructions: "Entered during initial onboarding. Verify with prescription label.",
        morning: m.morning ? "Scheduled" : "Off",
        afternoon: m.afternoon ? "Scheduled" : "Off",
        evening: m.evening ? "Scheduled" : "Off",
        night: m.night ? "Scheduled" : "Off",
        date: TODAY,
        status: "Active",
        source: "Onboarding intake",
      });
    }

    entries.push({
      id: uid(),
      patient: id,
      category: "caregiver",
      title: caregiverName.trim(),
      role: "Primary caretaker",
      phone: caregiverPhone.trim(),
      permissions: "Full coordination (demo)",
      availability: "Available · Registered at onboarding",
      date: TODAY,
      status: "Active",
      source: "Onboarding intake",
    });

    if (emergencyContactName.trim()) {
      entries.push({
        id: uid(),
        patient: id,
        category: "caregiver",
        title: emergencyContactName.trim(),
        role: "Secondary emergency contact",
        phone: emergencyPhone.trim(),
        permissions: "Emergency escalation",
        availability: "On call",
        date: TODAY,
        status: "Active",
        source: "Onboarding intake",
      });
    }

    entries.push({
      id: uid(),
      patient: id,
      category: "task",
      title: `Verify evening medicine & vitals check for ${patient.name.split(" ")[0]}`,
      caregiver: caregiverName.trim(),
      time: "19:30",
      date: TODAY,
      status: "Pending",
      source: "Onboarding workflow",
    });

    entries.push({
      id: uid(),
      patient: id,
      category: "notification",
      title: `${patient.name} profile ready · Review Care Free vs Family Plus`,
      type: "Onboarding complete",
      date: TODAY,
      status: "Unread",
      source: "MEDVITA Workspace",
      notes: `Assigned primary caretaker ${caregiverName.trim()} (${caregiverPhone.trim()}).`,
    });

    if (enableHighContrast) onSetHighContrast(true);

    onCompleteRegistration({
      patient,
      entries,
      enableHighContrast,
      accountHolder: {
        name: acctName.trim(),
        email: acctEmail.trim(),
        phone: acctPhone.trim(),
        role: careRole,
      },
    });
  }

  function handleSandboxPay(e: FormEvent) {
    e.preventDefault();
    if (selectedTier === "free") return;
    setPaying(true);
    setTimeout(() => {
      const txnId = `TXN-MV-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
      const amountInr = resolvePlanPriceInr(selectedTier, billingCycle);
      const methodLabel =
        paymentMethod === "upi"
          ? `UPI Mandate (${upiId || "sandbox@upi"})`
          : paymentMethod === "card"
            ? "Visa Test •••• 1111"
            : `Netbanking (${bankName})`;

      const doneReceipt = {
        txnId,
        tier: selectedTier,
        cycle: billingCycle,
        amountInr,
        method: methodLabel,
        timestamp: new Date().toLocaleString("en-IN"),
      };
      setPaying(false);
      setReceipt(doneReceipt);
      onActivateSubscription(selectedTier, billingCycle, txnId, methodLabel);
    }, 550);
  }

  const dialogTitle =
    mode === "onboarding"
      ? step === 1
        ? "Customer Onboarding · Step 1: Account Setup"
        : "Customer Onboarding · Step 2: Patient Health Registration"
      : mode === "gate"
        ? "Unlock Multi-Member Family & Pro Features"
        : mode === "subscription"
          ? "MEDVITA Subscription Portal · Free vs. Paid Plans"
          : "MEDVITA Payment Checkout (Sandbox Preview)";

  const strength = passwordStrength(password);

  return (
    <Dialog open={open} onOpenChange={() => onClose()} title={dialogTitle}>
      <div className="onboarding-shell">
        <div className="onboarding-stepper" role="navigation" aria-label="Customer journey steps">
          <button
            type="button"
            className={`step-pill ${mode === "onboarding" && step === 1 ? "active" : step === 2 || mode !== "onboarding" ? "done" : ""}`}
            onClick={() => {
              onModeChange("onboarding");
              setStep(1);
            }}
          >
            <span>1</span> Account Setup
          </button>
          <button
            type="button"
            className={`step-pill ${mode === "onboarding" && step === 2 ? "active" : ""}`}
            onClick={() => {
              onModeChange("onboarding");
              setStep(2);
            }}
          >
            <span>2</span> Health Intake
          </button>
          <button
            type="button"
            className={`step-pill ${mode === "subscription" || mode === "gate" ? "active" : ""}`}
            onClick={() => {
              setReceipt(null);
              onModeChange("subscription");
            }}
          >
            <span>3</span> Subscription Portal
          </button>
          <button
            type="button"
            className={`step-pill ${mode === "payment" ? "active" : ""}`}
            onClick={() => onModeChange("payment")}
          >
            <span>4</span> Payment Checkout
          </button>
        </div>

        {/* ==================== STEP 1: ACCOUNT REGISTRATION ==================== */}
        {mode === "onboarding" && step === 1 && (
          <form onSubmit={handleStep1Submit} className="onboarding-form">
            <div className="onboarding-toolbar">
              <div>
                <p className="muted">
                  Show judges how a new customer signs up with phone, password &amp; DPDP privacy consent.
                </p>
              </div>
              <button type="button" onClick={autofillStep1}>
                <Sparkles size={15} /> Auto-fill sample customer
              </button>
            </div>

            {step1Error && <p className="error">{step1Error}</p>}

            <div className="form-grid">
              <label>
                Account holder full name *
                <input
                  value={acctName}
                  onChange={(e) => setAcctName(e.target.value)}
                  placeholder="e.g., Rohan Kulkarni"
                />
              </label>
              <label>
                Email address *
                <input
                  type="email"
                  value={acctEmail}
                  onChange={(e) => setAcctEmail(e.target.value)}
                  placeholder="name@example.in"
                />
              </label>
              <label>
                Mobile phone number *
                <div className="inline-input-action">
                  <input
                    value={acctPhone}
                    onChange={(e) => {
                      setAcctPhone(e.target.value);
                      setOtpVerified(false);
                    }}
                    placeholder="+91 98204 51234"
                  />
                  <button
                    type="button"
                    className={otpVerified ? "primary" : ""}
                    onClick={() => {
                      if (acctPhone.replace(/\D/g, "").length >= 10) setOtpVerified(true);
                      else setStep1Error("Enter a 10+ digit phone number before demo OTP check.");
                    }}
                  >
                    {otpVerified ? (
                      <>
                        <Check size={14} /> OTP Verified
                      </>
                    ) : (
                      "Verify Demo OTP"
                    )}
                  </button>
                </div>
              </label>
              <label>
                Primary care goal
                <select value={careRole} onChange={(e) => setCareRole(e.target.value)}>
                  <option>Caring for elderly parents</option>
                  <option>Managing my own chronic / adult care</option>
                  <option>Whole multi-generational family</option>
                  <option>Newborn / child tracking</option>
                </select>
              </label>
              <label>
                Login password *
                <div className="inline-input-action">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword((v) => !v)}
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
                {password && (
                  <small className={`pw-strength ${strength.tone}`}>
                    Password strength: {strength.label}
                  </small>
                )}
              </label>
              <label>
                Confirm password *
                <input
                  type={showPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                />
              </label>
            </div>

            <label className="onboarding-consent-box">
              <input
                type="checkbox"
                checked={dpdpConsent}
                onChange={(e) => setDpdpConsent(e.target.checked)}
              />
              <span>
                I consent under DPDP Act 2023 guidelines.{" "}
                <small className="muted">
                  (Sandbox simulation only — passwords are never transmitted or stored.)
                </small>
              </span>
            </label>

            <div className="modal-actions">
              <button type="button" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="primary">
                Continue to Health Profile Intake <ArrowRight size={15} />
              </button>
            </div>
          </form>
        )}

        {/* ==================== STEP 2: HEALTH INTAKE ==================== */}
        {mode === "onboarding" && step === 2 && (
          <form onSubmit={handleStep2Submit} className="onboarding-form">
            <div className="onboarding-toolbar">
              <p className="muted">
                Register self or an elderly family member with vitals, allergies, caretaker phone &amp; starter meds.
              </p>
              <button type="button" onClick={autofillElderlyIntake}>
                <Sparkles size={15} /> Pre-fill elderly parent sample
              </button>
            </div>

            {step2Error && <p className="error">{step2Error}</p>}

            <div className="form-grid">
              <label>
                Patient full name *
                <input
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="e.g., Harish Kulkarni"
                />
              </label>
              <label>
                Relationship
                <select value={relationship} onChange={(e) => setRelationship(e.target.value)}>
                  <option>Self</option>
                  <option>Father</option>
                  <option>Mother</option>
                  <option>Spouse</option>
                  <option>Child</option>
                  <option>Grandparent</option>
                </select>
              </label>
              <label>
                Life stage category
                <select value={lifeStage} onChange={(e) => setLifeStage(e.target.value)}>
                  <option value="Elderly">Elderly Care (60+)</option>
                  <option value="Adult">Adult Health (18–59)</option>
                  <option value="Adolescent">Adolescent Health (Female)</option>
                  <option value="Adolescent boy">Adolescent Health (Male)</option>
                  <option value="Child">Child Health (1–12)</option>
                  <option value="Infant">Infant Care (0–12m)</option>
                </select>
              </label>
              <label>
                Age ({lifeStage === "Infant" ? "months" : "years"}) &amp; Sex
                <div className="inline-input-action">
                  <input
                    value={ageYears}
                    onChange={(e) => setAgeYears(e.target.value)}
                    placeholder="74"
                  />
                  <select value={sex} onChange={(e) => setSex(e.target.value)}>
                    <option>Male</option>
                    <option>Female</option>
                    <option>Prefer not to say</option>
                  </select>
                </div>
              </label>
              <label>
                Date of birth
                <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} />
              </label>
              <label>
                Blood group
                <select value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)}>
                  {["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-", "Not verified"].map((b) => (
                    <option key={b}>{b}</option>
                  ))}
                </select>
              </label>
              <label>
                Height (cm) &amp; Weight (kg){bmi ? ` · BMI ${bmi}` : ""}
                <div className="inline-input-action">
                  <input
                    value={heightCm}
                    onChange={(e) => setHeightCm(e.target.value)}
                    placeholder="168 cm"
                  />
                  <input
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    placeholder="69 kg"
                  />
                </div>
              </label>
              <label>
                Patient phone number *
                <input
                  value={patientPhone}
                  onChange={(e) => setPatientPhone(e.target.value)}
                  placeholder="+91 98204 59001"
                />
              </label>
              <label>
                Primary caretaker name *
                <input
                  value={caregiverName}
                  onChange={(e) => setCaregiverName(e.target.value)}
                  placeholder="Rohan Kulkarni"
                />
              </label>
              <label>
                Caretaker phone number *
                <input
                  value={caregiverPhone}
                  onChange={(e) => setCaregiverPhone(e.target.value)}
                  placeholder="+91 98204 51234"
                />
              </label>
              <label>
                Secondary emergency contact
                <input
                  value={emergencyContactName}
                  onChange={(e) => setEmergencyContactName(e.target.value)}
                  placeholder="Spouse / Sibling name"
                />
              </label>
              <label>
                Secondary emergency phone
                <input
                  value={emergencyPhone}
                  onChange={(e) => setEmergencyPhone(e.target.value)}
                  placeholder="+91 98204 59002"
                />
              </label>
              <label>
                Preferred doctor
                <input
                  value={doctorName}
                  onChange={(e) => setDoctorName(e.target.value)}
                />
              </label>
              <label>
                Preferred hospital / clinic
                <input
                  value={hospitalName}
                  onChange={(e) => setHospitalName(e.target.value)}
                />
              </label>
              <label>
                Baseline BP (Systolic / Diastolic mmHg)
                <div className="inline-input-action">
                  <input
                    value={bpSystolic}
                    onChange={(e) => setBpSystolic(e.target.value)}
                    placeholder="142"
                  />
                  <input
                    value={bpDiastolic}
                    onChange={(e) => setBpDiastolic(e.target.value)}
                    placeholder="84"
                  />
                </div>
              </label>
              <label>
                Baseline Blood Glucose (mg/dL)
                <input
                  value={bloodGlucose}
                  onChange={(e) => setBloodGlucose(e.target.value)}
                  placeholder="146"
                />
              </label>
              <label>
                Mobility &amp; fall-risk factor
                <select value={mobility} onChange={(e) => setMobility(e.target.value)}>
                  <option>Independent</option>
                  <option>Assisted walking (cane)</option>
                  <option>High fall risk / wheelchair support</option>
                  <option>Age-appropriate infant/child development</option>
                </select>
              </label>
              <label>
                Dietary preference
                <input
                  value={dietary}
                  onChange={(e) => setDietary(e.target.value)}
                  placeholder="e.g., Low-sodium diabetic diet"
                />
              </label>
            </div>

            <div className="onboarding-chip-section">
              <strong>Recorded chronic medical conditions</strong>
              <div className="onboarding-chip-row">
                {CONDITION_CHIPS.map((cond) => (
                  <button
                    key={cond}
                    type="button"
                    className={`family-quick-chip ${selectedConditions.includes(cond) ? "active" : ""}`}
                    onClick={() => toggleChip(selectedConditions, cond, setSelectedConditions)}
                  >
                    {cond}
                  </button>
                ))}
                <input
                  className="inline-chip-input"
                  value={customCondition}
                  onChange={(e) => setCustomCondition(e.target.value)}
                  placeholder="+ Other condition"
                />
              </div>
            </div>

            <div className="onboarding-chip-section">
              <strong>Known drug or food allergies</strong>
              <div className="onboarding-chip-row">
                {ALLERGY_CHIPS.map((al) => (
                  <button
                    key={al}
                    type="button"
                    className={`family-quick-chip ${selectedAllergies.includes(al) ? "active" : ""}`}
                    onClick={() => toggleChip(selectedAllergies, al, setSelectedAllergies)}
                  >
                    {al}
                  </button>
                ))}
              </div>
            </div>

            <div className="onboarding-chip-section">
              <strong>Starter daily medications</strong>
              <div className="starter-meds-list">
                {starterMeds.map((m) => (
                  <div className="starter-med-row" key={m.id}>
                    <strong>
                      {m.name} ({m.dosage})
                    </strong>
                    <span className="muted">
                      {[
                        m.morning && "Morning",
                        m.afternoon && "Afternoon",
                        m.evening && "Evening",
                        m.night && "Night",
                      ]
                        .filter(Boolean)
                        .join(" · ") || "As needed"}
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove ${m.name}`}
                      onClick={() => setStarterMeds(starterMeds.filter((x) => x.id !== m.id))}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
                <div className="inline-input-action">
                  <input
                    value={newMedName}
                    onChange={(e) => setNewMedName(e.target.value)}
                    placeholder="Add medicine name"
                  />
                  <input
                    value={newMedDosage}
                    onChange={(e) => setNewMedDosage(e.target.value)}
                    placeholder="Dosage (e.g. 500 mg)"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newMedName.trim()) return;
                      setStarterMeds([
                        ...starterMeds,
                        {
                          id: uid(),
                          name: newMedName.trim(),
                          dosage: newMedDosage.trim() || "1 tablet",
                          morning: true,
                          afternoon: false,
                          evening: false,
                          night: true,
                        },
                      ]);
                      setNewMedName("");
                      setNewMedDosage("");
                    }}
                  >
                    <Plus size={14} /> Add Med
                  </button>
                </div>
              </div>
            </div>

            <div className="onboarding-toggles-row">
              <label className="toggle">
                <input
                  type="checkbox"
                  checked={cognitiveSupport}
                  onChange={(e) => setCognitiveSupport(e.target.checked)}
                />
                Caregiver medication verification needed
              </label>
              {lifeStage.startsWith("Adolescent") && (
                <label className="toggle">
                  <input
                    type="checkbox"
                    checked={teenPrivacyShield}
                    onChange={(e) => setTeenPrivacyShield(e.target.checked)}
                  />
                  Enable Adolescent Privacy Shield
                </label>
              )}
              <label className="toggle">
                <input
                  type="checkbox"
                  checked={enableHighContrast}
                  onChange={(e) => setEnableHighContrast(e.target.checked)}
                />
                Enable High-Contrast Senior Mode
              </label>
            </div>

            <div className="modal-actions">
              <button type="button" onClick={() => setStep(1)}>
                <ArrowLeft size={15} /> Back to Step 1
              </button>
              <button type="submit" className="primary">
                <UserCheck size={15} /> Create Profile &amp; Launch Workspace
              </button>
            </div>
          </form>
        )}

        {/* ==================== STEP 4A: FREE-TIER GATE / SUBSCRIPTION PORTAL ==================== */}
        {(mode === "subscription" || mode === "gate") && (
          <div className="subscription-portal-modal">
            {mode === "gate" && (
              <div className="gate-callout">
                <ShieldCheck size={18} />
                <div>
                  <strong>Care Free includes 1 Registered Household Profile</strong>
                  <p>
                    Your individual emergency card, basic medications, and vitals remain permanently free.
                    Upgrade to <strong>Family Plus (₹1,999/yr)</strong> to register up to 6 family members
                    and unlock OCR, AI visit prep, caregiver handovers, and clinic PDF exports.
                  </p>
                </div>
              </div>
            )}

            <div className="portal-cycle-bar">
              <div>
                <strong>Choose Your Family Care Plan</strong>
                <small className="muted">
                  Current workspace plan: {PLANS[activePlan].name} ({billingCycle})
                </small>
              </div>
              <div className="segmented-control">
                <button
                  type="button"
                  className={`segmented-pill ${billingCycle === "monthly" ? "active" : ""}`}
                  onClick={() => setBillingCycle("monthly")}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  className={`segmented-pill ${billingCycle === "annual" ? "active" : ""}`}
                  onClick={() => setBillingCycle("annual")}
                >
                  Annual (Save ~33%)
                </button>
              </div>
            </div>

            <div className="portal-plan-grid">
              {PLAN_ORDER.map((tierId) => {
                const plan = PLANS[tierId];
                const price = resolvePlanPriceInr(tierId, billingCycle);
                const isSelected = selectedTier === tierId;
                const isActive = activePlan === tierId;
                return (
                  <div
                    key={tierId}
                    className={`portal-plan-card ${isSelected ? "selected" : ""} ${tierId === "family_plus" ? "popular" : ""}`}
                  >
                    <div className="portal-plan-head">
                      <h3>{plan.name}</h3>
                      {plan.badge && <span className="badge">{plan.badge}</span>}
                    </div>
                    <div className="portal-plan-price">
                      <strong>{price === 0 ? "₹0" : formatInr(price)}</strong>
                      <small>
                        {price === 0 ? "/ forever" : `/ ${billingCycle === "annual" ? "yr" : "mo"}`}
                      </small>
                    </div>
                    <p className="muted">{plan.tagline}</p>
                    <ul>
                      {plan.highlights.slice(0, 4).map((h) => (
                        <li key={h}>
                          <Check size={13} /> {h}
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      className={isSelected ? "primary" : ""}
                      onClick={() => {
                        setSelectedTier(tierId);
                        setReceipt(null);
                        if (tierId !== "free") onModeChange("payment");
                      }}
                    >
                      {isActive
                        ? "Current Active Tier"
                        : tierId === "free"
                          ? "Continue on Free"
                          : `Select ${plan.name} → Pay`}
                    </button>
                  </div>
                );
              })}
            </div>

            <details className="portal-matrix-details">
              <summary>Compare all Free vs. Paid MEDVITA features</summary>
              <div className="portal-matrix-rows">
                {FREE_VS_PAID_ROWS.map((r) => (
                  <div key={r.area} className="portal-matrix-row">
                    <strong>{r.area}</strong>
                    <span>Free: {r.freeTier}</span>
                    <span>Paid: {r.paidTier}</span>
                  </div>
                ))}
              </div>
            </details>
          </div>
        )}

        {/* ==================== STEP 4B: SANDBOX PAYMENT CHECKOUT INTERFACE ==================== */}
        {mode === "payment" && (
          <div className="checkout-modal">
            <div className="sandbox-notice">
              <Lock size={15} />
              <span>
                <strong>Sandbox Payment Simulation:</strong> Demonstrates Razorpay / UPI Autopay flow
                live for judges. No real money is charged.
              </span>
            </div>

            {receipt ? (
              <div className="checkout-receipt-card">
                <span className="receipt-check-badge">
                  <CheckCircle2 size={28} />
                </span>
                <h3>Subscription Activated: {PLANS[receipt.tier].name}</h3>
                <p>
                  {formatInr(receipt.amountInr)} ({receipt.cycle}) · {receipt.method}
                </p>
                <div className="receipt-details-box">
                  <div>
                    <span>Transaction ID</span>
                    <strong>{receipt.txnId}</strong>
                  </div>
                  <div>
                    <span>Timestamp</span>
                    <strong>{receipt.timestamp}</strong>
                  </div>
                  <div>
                    <span>Family Slots Unlocked</span>
                    <strong>Up to {PLANS[receipt.tier].maxProfiles} Profiles</strong>
                  </div>
                </div>
                <div className="modal-actions">
                  <button
                    type="button"
                    onClick={() =>
                      download(
                        `medvita-receipt-${receipt.txnId}.txt`,
                        `MEDVITA SANDBOX RECEIPT\nPlan: ${PLANS[receipt.tier].name}\nCycle: ${receipt.cycle}\nAmount: ${formatInr(receipt.amountInr)}\nMethod: ${receipt.method}\nTxn: ${receipt.txnId}\nNote: Demo sandbox receipt.`,
                      )
                    }
                  >
                    Download Receipt
                  </button>
                  <button type="button" className="primary" onClick={onClose}>
                    Launch Unlocked Family Workspace
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSandboxPay} className="checkout-grid">
                <div className="checkout-summary-pane">
                  <span className="eyebrow-tag">ORDER SUMMARY</span>
                  <h3>MEDVITA {PLANS[selectedTier].name}</h3>
                  <p className="muted">{PLANS[selectedTier].tagline}</p>

                  <div className="checkout-line-items">
                    <div>
                      <span>Plan ({billingCycle})</span>
                      <strong>{formatInr(resolvePlanPriceInr(selectedTier, billingCycle))}</strong>
                    </div>
                    <div>
                      <span>Taxes &amp; GST (Included)</span>
                      <strong>₹0</strong>
                    </div>
                    <div className="total">
                      <span>Total Payable Today</span>
                      <strong>{formatInr(resolvePlanPriceInr(selectedTier, billingCycle))}</strong>
                    </div>
                  </div>

                  <div className="checkout-unlock-list">
                    <strong>Instantly unlocks:</strong>
                    {PLANS[selectedTier].highlights.slice(0, 4).map((item) => (
                      <span key={item}>
                        <Check size={13} /> {item}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="checkout-method-pane">
                  <span className="eyebrow-tag">RAZORPAY / UPI CHECKOUT INTERFACE</span>
                  <div className="checkout-tabs" role="tablist">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={paymentMethod === "upi"}
                      className={paymentMethod === "upi" ? "active" : ""}
                      onClick={() => setPaymentMethod("upi")}
                    >
                      <QrCode size={14} /> UPI / QR
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={paymentMethod === "card"}
                      className={paymentMethod === "card" ? "active" : ""}
                      onClick={() => setPaymentMethod("card")}
                    >
                      <CreditCard size={14} /> Card
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={paymentMethod === "netbanking"}
                      className={paymentMethod === "netbanking" ? "active" : ""}
                      onClick={() => setPaymentMethod("netbanking")}
                    >
                      <Building2 size={14} /> Netbanking
                    </button>
                  </div>

                  {paymentMethod === "upi" && (
                    <div className="checkout-tab-panel">
                      <div className="upi-qr-box">
                        <QrCode size={42} />
                        <div>
                          <strong>UPI Autopay / Instant QR</strong>
                          <small className="muted">
                            Supports GPay, PhonePe, Paytm &amp; BHIM mandates
                          </small>
                        </div>
                      </div>
                      <label>
                        Or enter UPI ID
                        <input
                          value={upiId}
                          onChange={(e) => setUpiId(e.target.value)}
                          placeholder="name@okicici"
                        />
                      </label>
                    </div>
                  )}

                  {paymentMethod === "card" && (
                    <div className="checkout-tab-panel">
                      <label>
                        Test Card Number
                        <input defaultValue="4111 1111 1111 1111" readOnly />
                      </label>
                      <div className="inline-input-action">
                        <label>
                          Expiry
                          <input defaultValue="12/29" readOnly />
                        </label>
                        <label>
                          CVV
                          <input defaultValue="123" readOnly />
                        </label>
                      </div>
                    </div>
                  )}

                  {paymentMethod === "netbanking" && (
                    <div className="checkout-tab-panel">
                      <label>
                        Select Partner Bank
                        <select value={bankName} onChange={(e) => setBankName(e.target.value)}>
                          <option>HDFC Bank</option>
                          <option>ICICI Bank</option>
                          <option>State Bank of India</option>
                          <option>Axis Bank</option>
                        </select>
                      </label>
                    </div>
                  )}

                  <div className="modal-actions">
                    <button type="button" onClick={() => onModeChange("subscription")}>
                      <ArrowLeft size={15} /> Change Plan
                    </button>
                    <button type="submit" className="primary" disabled={paying}>
                      <Lock size={14} />
                      {paying
                        ? "Verifying Mandate…"
                        : `Pay ${formatInr(resolvePlanPriceInr(selectedTier, billingCycle))} (Sandbox)`}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </Dialog>
  );
}
