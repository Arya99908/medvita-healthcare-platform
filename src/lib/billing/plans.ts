export type PlanTier = "free" | "family_plus" | "care_pro" | "clinic_b2b";
export type BillingCycle = "monthly" | "annual";

export type PlanDefinition = {
  id: PlanTier;
  name: string;
  tagline: string;
  badge?: string;
  monthlyInr: number;
  annualInr: number;
  monthlyUsd: number;
  annualUsd: number;
  maxProfiles: number;
  maxActiveMeds: number | null;
  storageLimitMb: number;
  aiMonthlyQuota: number | null;
  allowsOcr: boolean;
  allowsCaregiverHandover: boolean;
  allowsAdolescentPrivacyShield: boolean;
  allowsDoctorPdfExport: boolean;
  allowsIcsSync: boolean;
  highlights: string[];
};

export const PLANS: Record<PlanTier, PlanDefinition> = {
  free: {
    id: "free",
    name: "Care Free",
    tagline: "Essential personal tracking & ethical emergency safety",
    monthlyInr: 0,
    annualInr: 0,
    monthlyUsd: 0,
    annualUsd: 0,
    maxProfiles: 1,
    maxActiveMeds: 5,
    storageLimitMb: 25,
    aiMonthlyQuota: 1,
    allowsOcr: false,
    allowsCaregiverHandover: false,
    allowsAdolescentPrivacyShield: false,
    allowsDoctorPdfExport: false,
    allowsIcsSync: false,
    highlights: [
      "1 individual profile",
      "Emergency ICE card & tel: ambulance dialler (always free)",
      "Allergy warnings & Light / Dark / High-Contrast WCAG modes",
      "Up to 5 active medications & 30-day vital logging",
      "5 document uploads (25 MB vault) + 1 sample AI preview / mo",
    ],
  },
  family_plus: {
    id: "family_plus",
    name: "Family Plus",
    tagline: "Built for parents & sandwich-generation households",
    badge: "Most Popular",
    monthlyInr: 249,
    annualInr: 1999,
    monthlyUsd: 4,
    annualUsd: 29,
    maxProfiles: 6,
    maxActiveMeds: null,
    storageLimitMb: 5120,
    aiMonthlyQuota: null,
    allowsOcr: true,
    allowsCaregiverHandover: true,
    allowsAdolescentPrivacyShield: true,
    allowsDoctorPdfExport: true,
    allowsIcsSync: true,
    highlights: [
      "Up to 6 family profiles across all 4 life stages (~₹28/member/mo)",
      "Adolescent Privacy Shield (sensitive logs excluded from shared views)",
      "Unlimited history, dual-line BP trends (7D–All) & PDF doctor exports",
      "Caregiver shift delegation, task check-offs & handover summaries",
      "5 GB encrypted vault + OCR extraction + unlimited AI visit prep",
      "Recurring .ics medical calendar sync & 14-day risk-free trial",
    ],
  },
  care_pro: {
    id: "care_pro",
    name: "Care Pro",
    tagline: "Intensive senior care, home nursing & imaging archives",
    badge: "Heavy Eldercare",
    monthlyInr: 499,
    annualInr: 3999,
    monthlyUsd: 7,
    annualUsd: 55,
    maxProfiles: 12,
    maxActiveMeds: null,
    storageLimitMb: 25600,
    aiMonthlyQuota: null,
    allowsOcr: true,
    allowsCaregiverHandover: true,
    allowsAdolescentPrivacyShield: true,
    allowsDoctorPdfExport: true,
    allowsIcsSync: true,
    highlights: [
      "Everything in Family Plus for up to 12 profiles",
      "Unlimited family & home-nurse caregiver coordination",
      "25 GB high-resolution imaging & discharge summary archive",
      "Priority missed-task & medication schedule escalations",
      "Priority ABDM / ABHA Personal Health Record sync roadmap access",
    ],
  },
  clinic_b2b: {
    id: "clinic_b2b",
    name: "Clinic B2B",
    tagline: "For pediatricians, physicians & geriatric clinics",
    badge: "B2B Partner",
    monthlyInr: 999,
    annualInr: 9990,
    monthlyUsd: 15,
    annualUsd: 150,
    maxProfiles: 999,
    maxActiveMeds: null,
    storageLimitMb: 51200,
    aiMonthlyQuota: null,
    allowsOcr: true,
    allowsCaregiverHandover: true,
    allowsAdolescentPrivacyShield: true,
    allowsDoctorPdfExport: true,
    allowsIcsSync: true,
    highlights: [
      "Verified Doctor Dashboard for patient-shared longitudinal histories",
      "Clean clinician-entered notes separated from AI visit summaries",
      "Includes 10 co-branded Family Plus trial passes per month",
      "Clinic-branded follow-up checklists & waiting-room QR onboarding",
    ],
  },
};

export const PLAN_ORDER: PlanTier[] = ["free", "family_plus", "care_pro", "clinic_b2b"];

export type FreeVsPaidRow = {
  area: string;
  freeTier: string;
  paidTier: string;
};

export const FREE_VS_PAID_ROWS: FreeVsPaidRow[] = [
  {
    area: "Patient Profiles & Switcher",
    freeTier: "1 individual profile + Emergency ICE card",
    paidTier: "Up to 6 profiles (Family Plus) / 12 profiles (Care Pro)",
  },
  {
    area: "Privacy & Adolescent Care",
    freeTier: "Standard education & single-profile controls",
    paidTier: "Adolescent Privacy Shield isolated from shared exports",
  },
  {
    area: "Vitals & Analytics",
    freeTier: "30-day history & 7-day trend chart",
    paidTier: "Unlimited history, 7D/14D/30D dual-line BP trends & PDF export",
  },
  {
    area: "Medications & Caregivers",
    freeTier: "Up to 5 active medications; 1 emergency contact",
    paidTier: "Unlimited meds (4 slots), Caregiver handovers & missed-task logs",
  },
  {
    area: "Document Vault, OCR & AI Briefs",
    freeTier: "5 uploads (25 MB) + 1 sample AI preview / month",
    paidTier: "5–25 GB encrypted vault, OCR extraction & unlimited AI visit prep",
  },
  {
    area: "Emergency & Accessibility",
    freeTier: "100% Free Always: ICE card, Ambulance dialler, Dark & High-Contrast",
    paidTier: "All emergency features + future live caregiver SMS alerts",
  },
];

export function resolvePlanPriceInr(tier: PlanTier, cycle: BillingCycle): number {
  const plan = PLANS[tier];
  return cycle === "annual" ? plan.annualInr : plan.monthlyInr;
}

export function formatInr(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}
