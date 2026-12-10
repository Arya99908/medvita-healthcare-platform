"use server";

import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { checkPatientQuota } from "@/lib/billing/entitlements";
import { checkRateLimit } from "@/lib/billing/security";

export type HealthEventFormState = { status: "idle" | "error" | "success"; message: string };
export type AppointmentFormState = HealthEventFormState;
export type AppointmentStatusFormState = HealthEventFormState;
export type MedicationFormState = HealthEventFormState;
export type MedicationStatusFormState = HealthEventFormState;
export type DocumentFormState = HealthEventFormState;
export type CareLogFormState = HealthEventFormState;

const localDateTimePattern = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

function isValidLocalDateTime(value: string) {
  const match = localDateTimePattern.exec(value);
  if (!match) return false;
  const [, yearText, monthText, dayText, hourText, minuteText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute));
  return year >= 1970 && date.getUTCFullYear() === year && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day && hour < 24 && minute < 60;
}

function isValidDateOnly(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const date = new Date(Date.UTC(year, month - 1, day));
  return year >= 1900 && date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function localDateTimeToUtc(value: string, offsetMinutes: number) {
  const match = localDateTimePattern.exec(value);
  if (!match) return Number.NaN;
  const [, year, month, day, hour, minute] = match.map(Number);
  return Date.UTC(year, month - 1, day, hour, minute) + offsetMinutes * 60_000;
}

const eventSchema = z.object({
  patientId: z.string().uuid("Choose a valid patient profile."),
  eventType: z.enum(["care_note", "symptom", "visit", "test_result", "other"]),
  title: z.string().trim().min(2, "Enter a short title.").max(120, "Keep the title under 120 characters."),
  description: z.string().trim().max(2000, "Keep the note under 2,000 characters.").optional().default(""),
  occurredAt: z.string().trim().optional().default("").refine((value) => !value || isValidLocalDateTime(value), "Enter a valid date and time."),
  occurredAtOffset: z.coerce.number().int().min(-840).max(840),
  visibility: z.enum(["general", "sensitive_adolescent"]),
});

const updateEventSchema = z.object({
  patientId: z.string().uuid("Choose a valid patient profile."),
  eventId: z.string().uuid("Choose a valid timeline entry."),
  eventType: z.enum(["care_note", "symptom", "visit", "test_result", "other"]),
  title: z.string().trim().min(2, "Enter a short title.").max(120, "Keep the title under 120 characters."),
  description: z.string().trim().max(2000, "Keep the note under 2,000 characters.").optional().default(""),
});

const deleteEventSchema = z.object({ patientId: z.string().uuid(), eventId: z.string().uuid() });

const appointmentSchema = z.object({
  patientId: z.string().uuid("Choose a valid patient profile."),
  eventType: z.enum(["doctor_appointment", "hospital_visit", "hospital_admission", "discharge_date", "laboratory_test", "imaging", "vaccination", "follow_up", "medication_refill", "exercise", "meal", "wellness_goal", "caregiver_visit", "home_nursing", "procedure", "therapy", "general"]).default("doctor_appointment"),
  title: z.string().trim().min(2, "Enter an appointment title.").max(120, "Keep the title under 120 characters."),
  startsAt: z.string().trim().min(1, "Choose a date and time.").refine(isValidLocalDateTime, "Enter a valid date and time."),
  startsAtOffset: z.coerce.number().int().min(-840).max(840),
  endsAt: z.string().trim().optional().default("").refine((value) => !value || isValidLocalDateTime(value), "Enter a valid end time."),
  endsAtOffset: z.coerce.number().int().min(-840).max(840),
  location: z.string().trim().max(200, "Keep the location under 200 characters.").optional().default(""),
  notes: z.string().trim().max(1000, "Keep calendar notes under 1,000 characters.").optional().default(""),
}).superRefine((value, context) => {
  if (value.endsAt && localDateTimeToUtc(value.endsAt, value.endsAtOffset) <= localDateTimeToUtc(value.startsAt, value.startsAtOffset)) {
    context.addIssue({ code: "custom", path: ["endsAt"], message: "End time must be after the start time." });
  }
});

const medicationSchema = z.object({
  patientId: z.string().uuid("Choose a valid patient profile."),
  medicineName: z.string().trim().min(2, "Enter the medicine name as written on its package or record.").max(120, "Keep the name under 120 characters."),
  genericName: z.string().trim().max(120, "Keep the generic name under 120 characters.").optional().default(""),
  strength: z.string().trim().max(80, "Keep the strength under 80 characters.").optional().default(""),
  route: z.string().trim().max(80, "Keep the route under 80 characters.").optional().default(""),
  instructions: z.string().trim().max(500, "Keep the directions under 500 characters.").optional().default(""),
  status: z.enum(["active", "historical"]),
  visibility: z.enum(["general", "sensitive_adolescent"]),
});

const medicationDetailsSchema = z.object({
  patientId: z.string().uuid("Choose a valid patient profile."),
  medicineName: z.string().trim().min(2, "Enter the medicine name as written on its package or record.").max(120, "Keep the name under 120 characters."),
  genericName: z.string().trim().max(120, "Keep the generic name under 120 characters.").optional().default(""),
  strength: z.string().trim().max(80, "Keep the strength under 80 characters.").optional().default(""),
  route: z.string().trim().max(80, "Keep the route under 80 characters.").optional().default(""),
  instructions: z.string().trim().max(500, "Keep the directions under 500 characters.").optional().default(""),
});

const medicationStatusSchema = z.object({
  patientId: z.string().uuid("Choose a valid patient profile."),
  medicationId: z.string().uuid("Choose a valid medicine note."),
  status: z.enum(["active", "paused", "discontinued", "historical"]),
});
const deleteMedicationSchema = z.object({ patientId: z.string().uuid(), medicationId: z.string().uuid() });

const medicationScheduleSchema = z.object({
  patientId: z.string().uuid("Choose a valid patient profile."),
  medicationId: z.string().uuid("Choose a valid medicine note."),
  frequency: z.string().trim().min(2, "Enter the frequency exactly as written in the care plan.").max(120, "Keep the frequency under 120 characters."),
  administrationTimes: z.string().trim().optional().default(""),
  startsOn: z.string().trim().optional().default("").refine((value) => !value || isValidDateOnly(value), "Enter a valid start date."),
  endsOn: z.string().trim().optional().default("").refine((value) => !value || isValidDateOnly(value), "Enter a valid end date."),
  reminderEnabled: z.enum(["true", "false"]).default("false"),
  reminderTimezone: z.string().trim().min(1).max(100).default("UTC").refine((value) => {
    try { new Intl.DateTimeFormat("en-US", { timeZone: value }); return true; } catch { return false; }
  }, "Choose a valid time zone."),
  reminderDays: z.array(z.coerce.number().int().min(0).max(6)).max(7).default([0, 1, 2, 3, 4, 5, 6]),
}).superRefine((value, context) => {
  const times = value.administrationTimes ? value.administrationTimes.split(",").map((time) => time.trim()) : [];
  if (times.length > 8 || times.some((time) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))) context.addIssue({ code: "custom", path: ["administrationTimes"], message: "Enter up to 8 valid times in 24-hour format, separated by commas." });
  if (new Set(times).size !== times.length) context.addIssue({ code: "custom", path: ["administrationTimes"], message: "Remove duplicate administration times." });
  if (value.startsOn && value.endsOn && value.endsOn < value.startsOn) context.addIssue({ code: "custom", path: ["endsOn"], message: "End date must be on or after the start date." });
  if (value.reminderEnabled === "true" && times.length === 0) context.addIssue({ code: "custom", path: ["administrationTimes"], message: "Enter at least one schedule time before turning reminders on." });
  if (value.reminderEnabled === "true" && value.reminderDays.length === 0) context.addIssue({ code: "custom", path: ["reminderDays"], message: "Choose at least one reminder day." });
});

const medicationAdministrationSchema = z.object({
  patientId: z.string().uuid("Choose a valid patient profile."),
  medicationId: z.string().uuid("Choose a valid medicine note."),
  scheduleId: z.string().trim().optional().default("").refine((value) => !value || z.string().uuid().safeParse(value).success, "Choose a valid schedule."),
  status: z.enum(["taken", "missed", "skipped", "uncertain"]),
  administeredAt: z.string().trim().refine(isValidLocalDateTime, "Enter a valid log date and time."),
  administeredAtOffset: z.coerce.number().int().min(-840).max(840),
  notes: z.string().trim().max(500, "Keep the note under 500 characters.").optional().default(""),
});

const appointmentStatusSchema = z.object({
  patientId: z.string().uuid("Choose a valid patient profile."),
  appointmentId: z.string().uuid("Choose a valid appointment."),
  status: z.enum(["scheduled", "completed", "cancelled"]),
});

const symptomSchema = z.object({
  patientId: z.string().uuid("Choose a valid patient profile."),
  symptom: z.string().trim().min(2, "Describe the observation briefly.").max(120, "Keep the description under 120 characters."),
  severity: z.coerce.number().int().min(1).max(5),
  notes: z.string().trim().max(500, "Keep the note under 500 characters.").optional().default(""),
  visibility: z.enum(["general", "sensitive_adolescent"]),
});

const feedingSchema = z.object({
  patientId: z.string().uuid("Choose a valid patient profile."),
  feedingType: z.enum(["breastfeeding", "formula", "solid_food", "other"]),
  quantityMl: z.string().trim().optional().default("").refine((value) => !value || (/^\d{1,4}(\.\d{1,1})?$/.test(value) && Number(value) <= 2000), "Enter a quantity from 0 to 2,000 ml."),
  durationMinutes: z.coerce.number().int().min(0).max(600).optional().default(0),
  notes: z.string().trim().max(500, "Keep the note under 500 characters.").optional().default(""),
});

const bowelSchema = z.object({
  patientId: z.string().uuid("Choose a valid patient profile."),
  consistency: z.string().trim().max(60, "Keep the consistency under 60 characters.").optional().default(""),
  color: z.string().trim().max(60, "Keep the colour under 60 characters.").optional().default(""),
  notes: z.string().trim().max(500, "Keep the note under 500 characters.").optional().default(""),
});

const vomitingSchema = z.object({
  patientId: z.string().uuid("Choose a valid patient profile."),
  count: z.coerce.number().int().min(1).max(50),
  associatedNotes: z.string().trim().max(500, "Keep the note under 500 characters.").optional().default(""),
});

const growthSchema = z.object({
  patientId: z.string().uuid("Choose a valid patient profile."),
  weightKg: z.string().trim().optional().default("").refine((value) => !value || (/^\d{1,3}(\.\d{1,2})?$/.test(value) && Number(value) > 0 && Number(value) <= 200), "Enter a weight greater than 0 and up to 200 kg."),
  heightCm: z.string().trim().optional().default("").refine((value) => !value || (/^\d{1,3}(\.\d{1,2})?$/.test(value) && Number(value) > 0 && Number(value) <= 250), "Enter a height greater than 0 and up to 250 cm."),
  headCircumferenceCm: z.string().trim().optional().default("").refine((value) => !value || (/^\d{1,2}(\.\d{1,2})?$/.test(value) && Number(value) > 0 && Number(value) <= 100), "Enter a head measurement greater than 0 and up to 100 cm."),
}).superRefine((value, context) => {
  if (!value.weightKg && !value.heightCm && !value.headCircumferenceCm) context.addIssue({ code: "custom", path: ["weightKg"], message: "Enter at least one measurement." });
});

const vitalRanges = {
  blood_pressure_systolic: { unit: "mmHg", min: 40, max: 300 },
  blood_pressure_diastolic: { unit: "mmHg", min: 20, max: 200 },
  blood_glucose: { unit: "mg/dL", min: 10, max: 1000 },
  weight: { unit: "kg", min: 0.1, max: 400 },
  height: { unit: "cm", min: 30, max: 250 },
  temperature: { unit: "°C", min: 25, max: 45 },
  heart_rate: { unit: "bpm", min: 20, max: 300 },
  oxygen_saturation: { unit: "%", min: 50, max: 100 },
} as const;

const vitalSchema = z.object({
  patientId: z.string().uuid("Choose a valid patient profile."),
  vitalType: z.enum(Object.keys(vitalRanges) as [keyof typeof vitalRanges, ...(keyof typeof vitalRanges)[]]),
  value: z.coerce.number().finite(),
}).superRefine((input, context) => {
  const range = vitalRanges[input.vitalType];
  if (input.value < range.min || input.value > range.max) context.addIssue({ code: "custom", path: ["value"], message: `Enter a value from ${range.min} to ${range.max} ${range.unit}.` });
});

const medicalConditionSchema = z.object({
  patientId: z.string().uuid("Choose a valid patient profile."),
  name: z.string().trim().min(2, "Enter the condition name.").max(100, "Keep the name under 100 characters."),
  status: z.enum(["active", "resolved", "historical"]),
  diagnosedOn: z.string().trim().optional().default("").refine((value) => !value || isValidDateOnly(value), "Enter a valid diagnosis date."),
  notes: z.string().trim().max(500, "Keep the note under 500 characters.").optional().default(""),
});

const caregiverTaskSchema = z.object({
  patientId: z.string().uuid("Choose a valid patient profile."),
  assignedTo: z.string().trim().optional().default("").refine((value) => !value || z.string().uuid().safeParse(value).success, "Choose an active caregiver."),
  title: z.string().trim().min(2, "Enter a short task name.").max(120, "Keep the task under 120 characters."),
  dueAt: z.string().trim().optional().default("").refine((value) => !value || isValidLocalDateTime(value), "Enter a valid due date and time."),
  dueAtOffset: z.coerce.number().int().min(-840).max(840),
  notes: z.string().trim().max(500, "Keep the note under 500 characters.").optional().default(""),
});

const caregiverTaskStatusSchema = z.object({
  patientId: z.string().uuid("Choose a valid patient profile."),
  taskId: z.string().uuid("Choose a valid care task."),
  status: z.enum(["open", "complete", "missed"]),
});

const emergencyContactSchema = z.object({
  patientId: z.string().uuid("Choose a valid patient profile."),
  displayName: z.string().trim().min(2, "Enter the contact's name.").max(80, "Keep the name under 80 characters."),
  relationship: z.string().trim().max(80, "Keep the relationship under 80 characters.").optional().default(""),
  phone: z.string().trim().min(7, "Enter a phone number with its country code where possible.").max(24, "Keep the phone number under 24 characters.").regex(/^\+?[0-9][0-9 ()-]{5,22}$/, "Enter a phone number using digits, spaces, parentheses, or hyphens."),
  priority: z.coerce.number().int().min(1).max(10),
});

const emergencyContactIdSchema = z.object({
  patientId: z.string().uuid("Choose a valid patient profile."),
  contactId: z.string().uuid("Choose a valid emergency contact."),
});

const emergencyAlertSchema = z.object({
  patientId: z.string().uuid("Choose a valid patient profile."),
  alertType: z.enum(["ambulance_call_requested", "sos_call_requested", "caregiver_call_requested"]),
});

const caregiverHandoverSchema = z.object({
  patientId: z.string().uuid("Choose a valid patient profile."),
  toUserId: z.string().trim().optional().default("").refine((value) => !value || z.string().uuid().safeParse(value).success, "Choose an active linked caregiver."),
  note: z.string().trim().max(500, "Keep the handover note under 500 characters.").optional().default(""),
});

const menstrualSchema = z.object({
  patientId: z.string().uuid("Choose a valid patient profile."),
  periodStart: z.string().trim().refine(isValidDateOnly, "Enter a valid start date."),
  periodEnd: z.string().trim().optional().default("").refine((value) => !value || isValidDateOnly(value), "Enter a valid end date."),
  flowNote: z.string().trim().max(300, "Keep flow notes under 300 characters.").optional().default(""),
  symptomNote: z.string().trim().max(500, "Keep symptom notes under 500 characters.").optional().default(""),
}).superRefine((value, context) => {
  if (value.periodEnd && value.periodEnd < value.periodStart) context.addIssue({ code: "custom", path: ["periodEnd"], message: "End date must be on or after the start date." });
});

const urinationSchema = z.object({
  patientId: z.string().uuid("Choose a valid patient profile."),
  urinationType: z.enum(["wet_diaper", "toilet", "other"]),
  count: z.coerce.number().int().min(1).max(100),
  volumeMl: z.string().trim().optional().default("").refine((value) => !value || (/^\d{1,4}(\.\d{1,1})?$/.test(value) && Number(value) > 0 && Number(value) <= 2000), "Enter a quantity greater than 0 and up to 2,000 ml."),
  notes: z.string().trim().max(500, "Keep the note under 500 characters.").optional().default(""),
});

const sleepSchema = z.object({
  patientId: z.string().uuid("Choose a valid patient profile."),
  sleepType: z.enum(["nap", "overnight", "other"]),
  startedAt: z.string().trim().refine(isValidLocalDateTime, "Enter a valid sleep start time."),
  startedAtOffset: z.coerce.number().int().min(-840).max(840),
  endedAt: z.string().trim().refine(isValidLocalDateTime, "Enter a valid sleep end time."),
  endedAtOffset: z.coerce.number().int().min(-840).max(840),
  notes: z.string().trim().max(500, "Keep the note under 500 characters.").optional().default(""),
}).superRefine((value, context) => {
  if (localDateTimeToUtc(value.endedAt, value.endedAtOffset) <= localDateTimeToUtc(value.startedAt, value.startedAtOffset)) {
    context.addIssue({ code: "custom", path: ["endedAt"], message: "End time must be after the start time." });
  }
});

const vaccinationSchema = z.object({
  patientId: z.string().uuid("Choose a valid patient profile."),
  vaccineName: z.string().trim().min(2, "Enter the vaccine name.").max(100),
  doseLabel: z.string().trim().max(60).optional().default(""),
  status: z.enum(["planned", "administered", "cancelled"]),
  dueOn: z.string().trim().optional().default("").refine((value) => !value || isValidDateOnly(value), "Enter a valid due date."),
  reminderEnabled: z.enum(["on", "off"]).default("off"),
  dueTimezone: z.string().trim().min(1).max(64).default("UTC").refine((value) => { try { new Intl.DateTimeFormat("en", { timeZone: value }); return true; } catch { return false; } }, "Choose a valid time zone."),
  administeredOn: z.string().trim().optional().default("").refine((value) => !value || isValidDateOnly(value), "Enter a valid administration date."),
  documentId: z.string().trim().optional().default("").refine((value) => !value || z.string().uuid().safeParse(value).success, "Choose a valid vaccination document."),
  notes: z.string().trim().max(500, "Keep the note under 500 characters.").optional().default(""),
}).superRefine((value, context) => {
  if (value.status === "planned" && !value.dueOn) context.addIssue({ code: "custom", path: ["dueOn"], message: "Add a due date for a planned vaccination." });
  if (value.status === "administered" && !value.administeredOn) context.addIssue({ code: "custom", path: ["administeredOn"], message: "Add the administration date for a completed vaccination." });
});

const milestoneSchema = z.object({
  patientId: z.string().uuid("Choose a valid patient profile."),
  milestoneName: z.string().trim().min(2, "Enter the milestone or observation.").max(100),
  domain: z.enum(["motor", "communication", "cognitive", "social_emotional", "self_care", "other"]),
  status: z.enum(["observed", "not_observed", "follow_up"]),
  recordedOn: z.string().trim().refine(isValidDateOnly, "Enter a valid observation date."),
  followUpOn: z.string().trim().optional().default("").refine((value) => !value || isValidDateOnly(value), "Enter a valid follow-up date."),
  reminderEnabled: z.enum(["on", "off"]).default("off"),
  reminderTimezone: z.string().trim().min(1).max(64).default("UTC").refine((value) => { try { new Intl.DateTimeFormat("en", { timeZone: value }); return true; } catch { return false; } }, "Choose a valid time zone."),
  notes: z.string().trim().max(500, "Keep the note under 500 characters.").optional().default(""),
}).superRefine((value, context) => {
  if (value.status === "follow_up" && !value.followUpOn) context.addIssue({ code: "custom", path: ["followUpOn"], message: "Add a follow-up date for this observation." });
});

const caregiverAvailabilitySchema = z.object({
  patientId: z.string().uuid("Choose a valid patient profile."),
  displayName: z.string().trim().min(2, "Enter a name to share with the care team.").max(80).refine((value) => !/[\u0000-\u001f\u007f]/.test(value), "Remove control characters from the name."),
  availabilityStatus: z.enum(["available", "limited", "unavailable"]),
  note: z.string().trim().max(160, "Keep the note under 160 characters.").optional().default(""),
});

const seniorObservationSchema = z.object({
  observationType: z.enum(["mobility", "fall", "activity", "appetite", "hydration"]),
  details: z.string().trim().min(3, "Add a short observation.").max(1000, "Keep the observation under 1,000 characters."),
  observedAt: z.string().trim().optional().default("").refine((value) => !value || isValidLocalDateTime(value), "Enter a valid observation date and time."),
  observedAtOffset: z.coerce.number().int().min(-840).max(840),
}).superRefine((value, context) => {
  if (value.observedAt && localDateTimeToUtc(value.observedAt, value.observedAtOffset) > Date.now()) {
    context.addIssue({ code: "custom", path: ["observedAt"], message: "An observation cannot be dated in the future." });
  }
});

const hospitalVisitSchema = z.object({
  visitAt: z.string().trim().min(1, "Choose the visit date and time.").refine(isValidLocalDateTime, "Enter a valid visit date and time."),
  visitAtOffset: z.coerce.number().int().min(-840).max(840),
  visitType: z.enum(["consultation", "emergency", "outpatient", "procedure", "other"]),
  facilityName: z.string().trim().max(160, "Keep the facility name under 160 characters.").refine((value) => !value || value.length >= 2, "Enter at least two characters for the facility name.").optional().default(""),
  providerName: z.string().trim().max(120, "Keep the clinician name under 120 characters.").refine((value) => !value || value.length >= 2, "Enter at least two characters for the clinician name.").optional().default(""),
  notes: z.string().trim().max(1200, "Keep the visit note under 1,200 characters.").optional().default(""),
  visibility: z.enum(["general", "sensitive_adolescent"]),
});

const hospitalAdmissionSchema = z.object({
  admittedAt: z.string().trim().min(1, "Choose the admission date and time.").refine(isValidLocalDateTime, "Enter a valid admission date and time."),
  admittedAtOffset: z.coerce.number().int().min(-840).max(840),
  dischargedAt: z.string().trim().optional().default("").refine((value) => !value || isValidLocalDateTime(value), "Enter a valid discharge date and time."),
  dischargedAtOffset: z.coerce.number().int().min(-840).max(840),
  facilityName: z.string().trim().max(160, "Keep the facility name under 160 characters.").refine((value) => !value || value.length >= 2, "Enter at least two characters for the facility name.").optional().default(""),
  summary: z.string().trim().max(2000, "Keep the discharge note under 2,000 characters.").optional().default(""),
  dischargeDocumentId: z.union([z.literal(""), z.string().uuid("Choose a valid discharge document.")]).optional().default(""),
  visibility: z.enum(["general", "sensitive_adolescent"]),
}).superRefine((value, context) => {
  if (value.dischargedAt && localDateTimeToUtc(value.dischargedAt, value.dischargedAtOffset) <= localDateTimeToUtc(value.admittedAt, value.admittedAtOffset)) {
    context.addIssue({ code: "custom", path: ["dischargedAt"], message: "Discharge time must be after admission time." });
  }
});

const laboratoryResultSchema = z.object({
  testName: z.string().trim().min(2, "Enter the test name as written on the report.").max(120, "Keep the test name under 120 characters."),
  valueText: z.string().trim().min(1, "Enter the result as written on the report.").max(160, "Keep the result under 160 characters."),
  unit: z.string().trim().max(40, "Keep the unit under 40 characters.").optional().default(""),
  referenceRange: z.string().trim().max(120, "Keep the reference range under 120 characters.").optional().default(""),
  resultDate: z.string().trim().optional().default("").refine((value) => !value || isValidDateOnly(value), "Enter a valid report date."),
  documentId: z.union([z.literal(""), z.string().uuid("Choose a valid report document.")]).optional().default(""),
  visibility: z.enum(["general", "sensitive_adolescent"]),
});

const structuredRecordBase = z.object({
  patientId: z.string().uuid("Choose a valid profile."),
  recordId: z.string().uuid("Choose a valid record."),
});
const nullableText = (max: number) => z.string().trim().max(max).transform((value) => value || null);
const nullableNumber = (min: number, max: number, decimals = 2) => z.preprocess(
  (value) => value === "" || value === null ? null : Number(value),
  z.number().finite().min(min).max(max).nullable(),
).refine((value) => value === null || Number(value.toFixed(decimals)) === value, "Enter a valid number of decimal places.");
const dateOnly = z.string().trim().optional().default("").refine((value) => !value || isValidDateOnly(value), "Enter a valid date.");
const structuredRecordUpdateSchema = z.discriminatedUnion("recordType", [
  structuredRecordBase.extend({ recordType: z.literal("symptom"), symptom: z.string().trim().min(2).max(120), severity: z.coerce.number().int().min(1).max(5), notes: nullableText(500) }),
  structuredRecordBase.extend({ recordType: z.literal("medical_condition"), name: z.string().trim().min(2).max(100), status: z.enum(["active", "resolved", "historical"]), diagnosed_on: dateOnly, notes: nullableText(500) }),
  structuredRecordBase.extend({ recordType: z.literal("vital"), vital_type: z.enum(Object.keys(vitalRanges) as [keyof typeof vitalRanges, ...(keyof typeof vitalRanges)[]]), value: z.coerce.number().finite() }).superRefine((input, context) => {
    const range = vitalRanges[input.vital_type];
    if (input.value < range.min || input.value > range.max) context.addIssue({ code: "custom", path: ["value"], message: `Enter a value from ${range.min} to ${range.max} ${range.unit}.` });
  }),
  structuredRecordBase.extend({ recordType: z.literal("feeding"), feeding_type: z.enum(["breastfeeding", "formula", "solid_food", "other"]), quantity_ml: nullableNumber(0, 2000, 1), duration_minutes: nullableNumber(0, 600, 0), notes: nullableText(500) }),
  structuredRecordBase.extend({ recordType: z.literal("bowel"), consistency: nullableText(60), color: nullableText(60), notes: nullableText(500) }),
  structuredRecordBase.extend({ recordType: z.literal("vomiting"), count: z.coerce.number().int().min(1).max(100), associated_notes: nullableText(500) }),
  structuredRecordBase.extend({ recordType: z.literal("growth"), weight_kg: nullableNumber(0.01, 250), height_cm: nullableNumber(0.01, 300), head_circumference_cm: nullableNumber(0.01, 100) }).superRefine((value, context) => {
    if (value.weight_kg === null && value.height_cm === null && value.head_circumference_cm === null) context.addIssue({ code: "custom", message: "Enter at least one measurement." });
  }),
  structuredRecordBase.extend({ recordType: z.literal("urination"), urination_type: z.enum(["wet_diaper", "toilet", "other"]), count: z.coerce.number().int().min(1).max(100), volume_ml: nullableNumber(0.1, 5000, 1), notes: nullableText(500) }),
  structuredRecordBase.extend({ recordType: z.literal("sleep"), sleep_type: z.enum(["nap", "overnight", "other"]), notes: nullableText(500) }),
  structuredRecordBase.extend({ recordType: z.literal("vaccination"), vaccine_name: z.string().trim().min(2).max(100), dose_label: nullableText(60), status: z.enum(["planned", "administered", "cancelled"]), due_on: dateOnly, administered_on: dateOnly, reminder_enabled: z.enum(["true", "false"]).default("false"), notes: nullableText(500) }).superRefine((value, context) => {
    if (value.status === "planned" && !value.due_on) context.addIssue({ code: "custom", path: ["due_on"], message: "Add a due date for a planned vaccination." });
    if ((value.status === "administered") !== Boolean(value.administered_on)) context.addIssue({ code: "custom", path: ["administered_on"], message: "An administered record needs an administered date, and other statuses must not have one." });
  }),
  structuredRecordBase.extend({ recordType: z.literal("developmental"), milestone_name: z.string().trim().min(2).max(100), domain: z.enum(["motor", "communication", "cognitive", "social_emotional", "self_care", "other"]), status: z.enum(["observed", "not_observed", "follow_up"]), recorded_on: z.string().trim().refine(isValidDateOnly, "Enter a valid observation date."), follow_up_on: dateOnly, reminder_enabled: z.enum(["true", "false"]).default("false"), notes: nullableText(500) }).superRefine((value, context) => {
    if (value.status === "follow_up" && !value.follow_up_on) context.addIssue({ code: "custom", path: ["follow_up_on"], message: "Add a follow-up date for this observation." });
  }),
  structuredRecordBase.extend({ recordType: z.literal("menstrual"), period_start: dateOnly, period_end: dateOnly, flow_note: nullableText(500), symptom_note: nullableText(500) }).superRefine((value, context) => {
    if (value.period_start && value.period_end && value.period_end < value.period_start) context.addIssue({ code: "custom", path: ["period_end"], message: "The end date must be on or after the start date." });
  }),
]);
type StructuredRecordType = z.infer<typeof structuredRecordUpdateSchema>["recordType"];
const structuredRecordDeleteSchema = structuredRecordBase.extend({ recordType: z.enum(["symptom", "medical_condition", "vital", "feeding", "bowel", "vomiting", "growth", "urination", "sleep", "vaccination", "developmental", "menstrual"]) });

const documentSchema = z.object({
  patientId: z.string().uuid("Choose a valid patient profile."),
  displayName: z.string().trim().min(2, "Enter a short document label.").max(80, "Keep the label under 80 characters.").refine((value) => !/[\u0000-\u001f\u007f]/.test(value), "Remove control characters from the document label."),
  documentType: z.enum(["care_summary", "test_result", "prescription_copy", "vaccination_certificate", "other"]),
  documentDate: z.string().trim().optional().default("").refine((value) => !value || isValidLocalDateTime(`${value}T00:00`), "Enter a valid document date."),
  visibility: z.enum(["general", "sensitive_adolescent"]),
});

const documentRemovalSchema = z.object({
  patientId: z.string().uuid("Choose a valid patient profile."),
  documentId: z.string().uuid("Choose a valid document."),
});

const documentMimeTypes = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
} as const;

async function hasMatchingFileSignature(file: File) {
  const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  if (file.type === "application/pdf") return new TextDecoder().decode(bytes.slice(0, 5)) === "%PDF-";
  if (file.type === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (file.type === "image/png") return [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((byte, index) => bytes[index] === byte);
  return false;
}

export async function createHealthEvent(patientId: string, _previous: HealthEventFormState, formData: FormData): Promise<HealthEventFormState> {
  const parsed = eventSchema.safeParse({
    patientId,
    eventType: formData.get("eventType"),
    title: formData.get("title"),
    description: formData.get("description") ?? "",
    occurredAt: formData.get("occurredAt") ?? "",
    occurredAtOffset: formData.get("occurredAtOffset") ?? "0",
    visibility: formData.get("visibility"),
  });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the note details and try again." };

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before adding a note." };

  const [{ data: profile, error: profileError }, { data: relationship, error: relationshipError }] = await Promise.all([
    supabase.from("patient_profiles").select("id,life_stage").eq("id", parsed.data.patientId).maybeSingle(),
    supabase.from("patient_relationships").select("relationship_role,status,can_read,can_write").eq("patient_id", parsed.data.patientId).eq("user_id", user.id).maybeSingle(),
  ]);
  if (profileError || relationshipError || !profile || relationship?.status !== "active" || !relationship.can_read || !relationship.can_write) {
    return { status: "error", message: "You do not have active write access to this profile." };
  }
  if (parsed.data.visibility === "sensitive_adolescent" && profile.life_stage !== "adolescent") {
    return { status: "error", message: "Sensitive adolescent notes can only be added to an adolescent profile." };
  }

  const { error } = await supabase.from("health_events").insert({
    patient_id: parsed.data.patientId,
    event_type: parsed.data.eventType,
    title: parsed.data.title,
    description: parsed.data.description || null,
    source: relationship.relationship_role === "patient" ? "patient" : relationship.relationship_role === "doctor" ? "clinician" : "caregiver",
    verification_status: "unverified",
    visibility: parsed.data.visibility,
    created_by: user.id,
    ...(parsed.data.occurredAt ? { occurred_at: new Date(localDateTimeToUtc(parsed.data.occurredAt, parsed.data.occurredAtOffset)).toISOString() } : {}),
  });

  if (error) return { status: "error", message: "The note could not be saved. Check your access and try again." };
  revalidatePath(`/account/patients/${parsed.data.patientId}`);
  return { status: "success", message: "Note saved as an unverified entry." };
}

export async function updateHealthEvent(_previous: HealthEventFormState, formData: FormData): Promise<HealthEventFormState> {
  const parsed = updateEventSchema.safeParse({ patientId: formData.get("patientId"), eventId: formData.get("eventId"), eventType: formData.get("eventType"), title: formData.get("title"), description: formData.get("description") ?? "" });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the note details and try again." };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before updating a note." };
  const { data: relationship, error: relationshipError } = await supabase.from("patient_relationships").select("status,can_read,can_write").eq("patient_id", parsed.data.patientId).eq("user_id", user.id).maybeSingle();
  if (relationshipError || relationship?.status !== "active" || !relationship.can_read || !relationship.can_write) return { status: "error", message: "You need active write access to update a timeline note." };
  const { data, error } = await supabase.from("health_events").update({ event_type: parsed.data.eventType, title: parsed.data.title, description: parsed.data.description || null })
    .eq("id", parsed.data.eventId).eq("patient_id", parsed.data.patientId).eq("created_by", user.id).eq("verification_status", "unverified").select("id").maybeSingle();
  if (error || !data) return { status: "error", message: "Only your own unverified note can be updated. Check profile access and try again." };
  revalidatePath(`/account/patients/${parsed.data.patientId}`);
  revalidatePath(`/account/patients/${parsed.data.patientId}/reports`);
  return { status: "success", message: "Your note was updated. It remains unverified." };
}

export async function deleteHealthEvent(_previous: HealthEventFormState, formData: FormData): Promise<HealthEventFormState> {
  const parsed = deleteEventSchema.safeParse({ patientId: formData.get("patientId"), eventId: formData.get("eventId") });
  if (!parsed.success) return { status: "error", message: "Choose a valid timeline note." };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before removing a note." };
  const { data: relationship, error: relationshipError } = await supabase.from("patient_relationships").select("status,can_read,can_write").eq("patient_id", parsed.data.patientId).eq("user_id", user.id).maybeSingle();
  if (relationshipError || relationship?.status !== "active" || !relationship.can_read || !relationship.can_write) return { status: "error", message: "You need active write access to remove a timeline note." };
  const { data, error } = await supabase.from("health_events").delete().eq("id", parsed.data.eventId).eq("patient_id", parsed.data.patientId).eq("created_by", user.id).eq("verification_status", "unverified").select("id").maybeSingle();
  if (error || !data) return { status: "error", message: "Only your own unverified note can be removed. Check profile access and try again." };
  revalidatePath(`/account/patients/${parsed.data.patientId}`);
  revalidatePath(`/account/patients/${parsed.data.patientId}/reports`);
  return { status: "success", message: "Your note was removed. The profile activity history keeps a record of the removal." };
}

export async function createSymptomObservation(patientId: string, _previous: HealthEventFormState, formData: FormData): Promise<HealthEventFormState> {
  const parsed = symptomSchema.safeParse({
    patientId,
    symptom: formData.get("symptom"),
    severity: formData.get("severity"),
    notes: formData.get("notes") ?? "",
    visibility: formData.get("visibility"),
  });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the symptom details and try again." };

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before adding an observation." };
  const [{ data: profile, error: profileError }, { data: relationship, error: relationshipError }] = await Promise.all([
    supabase.from("patient_profiles").select("id,life_stage").eq("id", patientId).maybeSingle(),
    supabase.from("patient_relationships").select("status,can_read,can_write").eq("patient_id", patientId).eq("user_id", user.id).maybeSingle(),
  ]);
  if (profileError || relationshipError || !profile || relationship?.status !== "active" || !relationship.can_read || !relationship.can_write) {
    return { status: "error", message: "You do not have active write access to this profile." };
  }
  if (parsed.data.visibility === "sensitive_adolescent" && profile.life_stage !== "adolescent") {
    return { status: "error", message: "Sensitive adolescent observations require an adolescent profile." };
  }

  const { error } = await supabase.from("symptom_observations").insert({
    patient_id: patientId,
    symptom: parsed.data.symptom,
    severity: parsed.data.severity,
    notes: parsed.data.notes || null,
    visibility: parsed.data.visibility,
    created_by: user.id,
  });
  if (error) return { status: "error", message: "The observation could not be saved. Check your access and try again." };
  revalidatePath(`/account/patients/${patientId}`);
  return { status: "success", message: "Self-reported observation saved as unverified." };
}

export async function createFeedingRecord(patientId: string, _previous: CareLogFormState, formData: FormData): Promise<CareLogFormState> {
  const parsed = feedingSchema.safeParse({ patientId, feedingType: formData.get("feedingType"), quantityMl: formData.get("quantityMl") ?? "", durationMinutes: formData.get("durationMinutes") ?? "0", notes: formData.get("notes") ?? "" });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the feeding details and try again." };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before saving a care log." };
  const [{ data: profile, error: profileError }, { data: relationship, error: relationshipError }] = await Promise.all([
    supabase.from("patient_profiles").select("id,life_stage").eq("id", patientId).maybeSingle(),
    supabase.from("patient_relationships").select("status,can_read,can_write").eq("patient_id", patientId).eq("user_id", user.id).maybeSingle(),
  ]);
  if (profileError || relationshipError || !profile || !["infant", "child"].includes(profile.life_stage) || relationship?.status !== "active" || !relationship.can_read || !relationship.can_write) return { status: "error", message: "Active write access to an infant or child profile is required." };
  const { error } = await supabase.from("feeding_records").insert({ patient_id: patientId, feeding_type: parsed.data.feedingType, quantity_ml: parsed.data.quantityMl ? Number(parsed.data.quantityMl) : null, duration_minutes: parsed.data.durationMinutes || null, notes: parsed.data.notes || null, created_by: user.id });
  if (error) return { status: "error", message: "The feeding log could not be saved. Check your access and try again." };
  revalidatePath(`/account/patients/${patientId}`);
  return { status: "success", message: "Feeding log saved as a caregiver or patient report." };
}

export async function createBowelMovementRecord(patientId: string, _previous: CareLogFormState, formData: FormData): Promise<CareLogFormState> {
  const parsed = bowelSchema.safeParse({ patientId, consistency: formData.get("consistency") ?? "", color: formData.get("color") ?? "", notes: formData.get("notes") ?? "" });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the care log and try again." };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before saving a care log." };
  const [{ data: profile, error: profileError }, { data: relationship, error: relationshipError }] = await Promise.all([
    supabase.from("patient_profiles").select("id,life_stage").eq("id", patientId).maybeSingle(),
    supabase.from("patient_relationships").select("status,can_read,can_write").eq("patient_id", patientId).eq("user_id", user.id).maybeSingle(),
  ]);
  if (profileError || relationshipError || !profile || !["infant", "child"].includes(profile.life_stage) || relationship?.status !== "active" || !relationship.can_read || !relationship.can_write) return { status: "error", message: "Active write access to an infant or child profile is required." };
  const { error } = await supabase.from("bowel_movement_records").insert({ patient_id: patientId, consistency: parsed.data.consistency || null, color: parsed.data.color || null, notes: parsed.data.notes || null, created_by: user.id });
  if (error) return { status: "error", message: "The care log could not be saved. Check your access and try again." };
  revalidatePath(`/account/patients/${patientId}`);
  return { status: "success", message: "Care log saved as a caregiver or patient report." };
}

export async function createVomitingRecord(patientId: string, _previous: CareLogFormState, formData: FormData): Promise<CareLogFormState> {
  const parsed = vomitingSchema.safeParse({ patientId, count: formData.get("count"), associatedNotes: formData.get("associatedNotes") ?? "" });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the care log and try again." };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before saving a care log." };
  const [{ data: profile, error: profileError }, { data: relationship, error: relationshipError }] = await Promise.all([
    supabase.from("patient_profiles").select("id,life_stage").eq("id", patientId).maybeSingle(),
    supabase.from("patient_relationships").select("status,can_read,can_write").eq("patient_id", patientId).eq("user_id", user.id).maybeSingle(),
  ]);
  if (profileError || relationshipError || !profile || !["infant", "child"].includes(profile.life_stage) || relationship?.status !== "active" || !relationship.can_read || !relationship.can_write) return { status: "error", message: "Active write access to an infant or child profile is required." };
  const { error } = await supabase.from("vomiting_records").insert({ patient_id: patientId, count: parsed.data.count, associated_notes: parsed.data.associatedNotes || null, created_by: user.id });
  if (error) return { status: "error", message: "The care log could not be saved. Check your access and try again." };
  revalidatePath(`/account/patients/${patientId}`);
  return { status: "success", message: "Care log saved as a caregiver or patient report." };
}

export async function createGrowthRecord(patientId: string, _previous: CareLogFormState, formData: FormData): Promise<CareLogFormState> {
  const parsed = growthSchema.safeParse({ patientId, weightKg: formData.get("weightKg") ?? "", heightCm: formData.get("heightCm") ?? "", headCircumferenceCm: formData.get("headCircumferenceCm") ?? "" });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the measurements and try again." };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before saving measurements." };
  const [{ data: profile, error: profileError }, { data: relationship, error: relationshipError }] = await Promise.all([
    supabase.from("patient_profiles").select("id,life_stage").eq("id", patientId).maybeSingle(),
    supabase.from("patient_relationships").select("status,can_read,can_write").eq("patient_id", patientId).eq("user_id", user.id).maybeSingle(),
  ]);
  if (profileError || relationshipError || !profile || !["infant", "child"].includes(profile.life_stage) || relationship?.status !== "active" || !relationship.can_read || !relationship.can_write) return { status: "error", message: "Active write access to an infant or child profile is required." };
  const { error } = await supabase.from("growth_records").insert({ patient_id: patientId, weight_kg: parsed.data.weightKg ? Number(parsed.data.weightKg) : null, height_cm: parsed.data.heightCm ? Number(parsed.data.heightCm) : null, head_circumference_cm: parsed.data.headCircumferenceCm ? Number(parsed.data.headCircumferenceCm) : null, created_by: user.id });
  if (error) return { status: "error", message: "The growth record could not be saved. Check your access and try again." };
  revalidatePath(`/account/patients/${patientId}`);
  return { status: "success", message: "Measurements saved as an unverified report." };
}

export async function createVitalRecord(patientId: string, _previous: CareLogFormState, formData: FormData): Promise<CareLogFormState> {
  const parsed = vitalSchema.safeParse({ patientId, vitalType: formData.get("vitalType"), value: formData.get("value") });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the reading and try again." };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before saving a reading." };
  const [{ data: profile, error: profileError }, { data: relationship, error: relationshipError }] = await Promise.all([
    supabase.from("patient_profiles").select("id,life_stage").eq("id", patientId).maybeSingle(),
    supabase.from("patient_relationships").select("relationship_role,status,can_read,can_write").eq("patient_id", patientId).eq("user_id", user.id).maybeSingle(),
  ]);
  const isAdultStage = profile && ["adult", "senior"].includes(profile.life_stage);
  const isChildTemperature = profile && ["infant", "child"].includes(profile.life_stage) && parsed.data.vitalType === "temperature";
  if (profileError || relationshipError || !profile || (!isAdultStage && !isChildTemperature) || relationship?.status !== "active" || !relationship.can_read || !relationship.can_write) return { status: "error", message: "Adults and seniors can add vital readings; infant and child profiles can record temperature only." };
  const range = vitalRanges[parsed.data.vitalType];
  const role = relationship.relationship_role;
  const source = role === "patient" ? "patient" : role === "doctor" ? "clinician" : "caregiver";
  const { error } = await supabase.from("vitals").insert({ patient_id: patientId, vital_type: parsed.data.vitalType, value: parsed.data.value, unit: range.unit, source, verification_status: "unverified", created_by: user.id });
  if (error) return { status: "error", message: "The reading could not be saved. Check your access and try again." };
  revalidatePath(`/account/patients/${patientId}`);
  return { status: "success", message: "Reading saved as an unverified report." };
}

export async function createMedicalCondition(patientId: string, _previous: CareLogFormState, formData: FormData): Promise<CareLogFormState> {
  const parsed = medicalConditionSchema.safeParse({ patientId, name: formData.get("name"), status: formData.get("status"), diagnosedOn: formData.get("diagnosedOn") ?? "", notes: formData.get("notes") ?? "" });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the condition details and try again." };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before saving a condition." };
  const [{ data: profile, error: profileError }, { data: relationship, error: relationshipError }] = await Promise.all([
    supabase.from("patient_profiles").select("id,life_stage").eq("id", patientId).maybeSingle(),
    supabase.from("patient_relationships").select("relationship_role,status,can_read,can_write").eq("patient_id", patientId).eq("user_id", user.id).maybeSingle(),
  ]);
  if (profileError || relationshipError || !profile || !["adult", "senior"].includes(profile.life_stage) || relationship?.status !== "active" || !relationship.can_read || !relationship.can_write) return { status: "error", message: "Active write access to an adult or senior profile is required." };
  const reportedBy = relationship.relationship_role === "patient" ? "patient" : relationship.relationship_role === "doctor" ? "clinician" : "caregiver";
  const { error } = await supabase.from("medical_conditions").insert({ patient_id: patientId, name: parsed.data.name, status: parsed.data.status, diagnosed_on: parsed.data.diagnosedOn || null, notes: parsed.data.notes || null, reported_by: reportedBy, verification_status: "unverified", created_by: user.id });
  if (error) return { status: "error", message: "The condition note could not be saved. Check your access and try again." };
  revalidatePath(`/account/patients/${patientId}`);
  return { status: "success", message: "Condition saved as an unverified report." };
}

export async function createCaregiverTask(patientId: string, _previous: CareLogFormState, formData: FormData): Promise<CareLogFormState> {
  const parsed = caregiverTaskSchema.safeParse({ patientId, assignedTo: formData.get("assignedTo") ?? "", title: formData.get("title"), dueAt: formData.get("dueAt") ?? "", dueAtOffset: formData.get("dueAtOffset") ?? "0", notes: formData.get("notes") ?? "" });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the task and try again." };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before adding a care task." };
  const [{ data: profile, error: profileError }, { data: relationship, error: relationshipError }] = await Promise.all([
    supabase.from("patient_profiles").select("id,life_stage").eq("id", patientId).maybeSingle(),
    supabase.from("patient_relationships").select("status,can_read,can_write").eq("patient_id", patientId).eq("user_id", user.id).maybeSingle(),
  ]);
  if (profileError || relationshipError || !profile || !["adult", "senior"].includes(profile.life_stage) || relationship?.status !== "active" || !relationship.can_read || !relationship.can_write) return { status: "error", message: "Active write access to an adult or senior profile is required." };
  const assignedTo = parsed.data.assignedTo || user.id;
  if (assignedTo !== user.id) {
    const { data: assignee, error: assigneeError } = await supabase.from("patient_relationships").select("user_id").eq("patient_id", patientId).eq("user_id", assignedTo).eq("status", "active").eq("can_read", true).eq("can_write", true).in("relationship_role", ["caregiver", "family_member", "guardian", "nurse"]).maybeSingle();
    if (assigneeError || !assignee) return { status: "error", message: "Assign tasks only to a linked caregiver with active write access." };
  }
  const { error } = await supabase.from("caregiver_tasks").insert({ patient_id: patientId, title: parsed.data.title, due_at: parsed.data.dueAt ? new Date(localDateTimeToUtc(parsed.data.dueAt, parsed.data.dueAtOffset)).toISOString() : null, notes: parsed.data.notes || null, assigned_to: assignedTo, created_by: user.id });
  if (error) return { status: "error", message: "The care task could not be saved. Check your access and try again." };
  revalidatePath(`/account/patients/${patientId}`);
  return { status: "success", message: "Care task added to this profile." };
}

export async function updateCaregiverTaskStatus(patientId: string, _previous: CareLogFormState, formData: FormData): Promise<CareLogFormState> {
  const parsed = caregiverTaskStatusSchema.safeParse({ patientId, taskId: formData.get("taskId"), status: formData.get("status") });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the task and try again." };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before updating this care task." };
  const [{ data: profile, error: profileError }, { data: relationship, error: relationshipError }] = await Promise.all([
    supabase.from("patient_profiles").select("id,life_stage").eq("id", patientId).maybeSingle(),
    supabase.from("patient_relationships").select("status,can_read,can_write").eq("patient_id", patientId).eq("user_id", user.id).maybeSingle(),
  ]);
  if (profileError || relationshipError || !profile || !["adult", "senior"].includes(profile.life_stage) || relationship?.status !== "active" || !relationship.can_read || !relationship.can_write) return { status: "error", message: "Active write access to an adult or senior profile is required." };
  let update = supabase.from("caregiver_tasks").update({ status: parsed.data.status }).eq("id", parsed.data.taskId).eq("patient_id", patientId);
  if (parsed.data.status === "missed") update = update.eq("status", "open").lte("due_at", new Date().toISOString());
  const { data, error } = await update.select("id").maybeSingle();
  if (error || !data) return { status: "error", message: parsed.data.status === "missed" ? "Only an open task whose due time has passed can be marked missed." : "This care task could not be updated. Check your access and try again." };
  revalidatePath(`/account/patients/${patientId}`);
  return { status: "success", message: parsed.data.status === "complete" ? "Care task marked complete." : parsed.data.status === "missed" ? "Care task marked missed." : "Care task reopened." };
}

export async function setCaregiverAvailability(_previous: CareLogFormState, formData: FormData): Promise<CareLogFormState> {
  const parsed = caregiverAvailabilitySchema.safeParse({
    patientId: formData.get("patientId"),
    displayName: formData.get("displayName"),
    availabilityStatus: formData.get("availabilityStatus"),
    note: formData.get("note") ?? "",
  });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the availability details and try again." };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before sharing availability." };
  const { data: relationship, error: relationshipError } = await supabase.from("patient_relationships")
    .select("relationship_role,status,can_read,can_write")
    .eq("patient_id", parsed.data.patientId).eq("user_id", user.id).maybeSingle();
  if (relationshipError || relationship?.status !== "active" || !relationship.can_read || !relationship.can_write || !["caregiver", "family_member", "nurse"].includes(relationship.relationship_role)) {
    return { status: "error", message: "Active write access as a caregiver, family member, or nurse is required to share availability." };
  }
  const { error } = await supabase.from("caregiver_availability").upsert({
    patient_id: parsed.data.patientId,
    user_id: user.id,
    display_name: parsed.data.displayName,
    availability_status: parsed.data.availabilityStatus,
    note: parsed.data.note || null,
    updated_at: new Date().toISOString(),
  }, { onConflict: "patient_id,user_id" });
  if (error) return { status: "error", message: "Availability could not be shared. Check your profile access and try again." };
  revalidatePath(`/account/patients/${parsed.data.patientId}`);
  return { status: "success", message: "Availability shared with this profile's authorized care team." };
}

export async function createSeniorCareObservation(patientId: string, _previous: CareLogFormState, formData: FormData): Promise<CareLogFormState> {
  const parsed = seniorObservationSchema.safeParse({
    observationType: formData.get("observationType"),
    details: formData.get("details"),
    observedAt: formData.get("observedAt") ?? "",
    observedAtOffset: formData.get("observedAtOffset") ?? "0",
  });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the observation details and try again." };

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before adding an observation." };
  const [{ data: profile, error: profileError }, { data: relationship, error: relationshipError }] = await Promise.all([
    supabase.from("patient_profiles").select("life_stage").eq("id", patientId).maybeSingle(),
    supabase.from("patient_relationships").select("relationship_role,status,can_read,can_write").eq("patient_id", patientId).eq("user_id", user.id).maybeSingle(),
  ]);
  const allowedRoles = ["patient", "guardian", "caregiver", "family_member", "nurse"];
  if (profileError || relationshipError || profile?.life_stage !== "senior" || relationship?.status !== "active" || !relationship.can_read || !relationship.can_write || !allowedRoles.includes(relationship.relationship_role)) {
    return { status: "error", message: "Active write access as the senior patient or a linked care partner is required." };
  }

  const { error } = await supabase.from("senior_care_observations").insert({
    patient_id: patientId,
    observation_type: parsed.data.observationType,
    details: parsed.data.details,
    observed_at: parsed.data.observedAt ? new Date(localDateTimeToUtc(parsed.data.observedAt, parsed.data.observedAtOffset)).toISOString() : new Date().toISOString(),
    source: relationship.relationship_role === "patient" ? "patient" : "caregiver",
    verification_status: "unverified",
    created_by: user.id,
  });
  if (error) return { status: "error", message: "The observation could not be saved. Check your profile access and try again." };
  revalidatePath(`/account/patients/${patientId}`);
  return { status: "success", message: "Observation saved as an unverified patient or caregiver report." };
}

export async function createHospitalVisit(patientId: string, _previous: CareLogFormState, formData: FormData): Promise<CareLogFormState> {
  const parsed = hospitalVisitSchema.safeParse({
    visitAt: formData.get("visitAt"), visitAtOffset: formData.get("visitAtOffset") ?? "0",
    visitType: formData.get("visitType"), facilityName: formData.get("facilityName") ?? "",
    providerName: formData.get("providerName") ?? "", notes: formData.get("notes") ?? "",
    visibility: formData.get("visibility") ?? "general",
  });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the visit details and try again." };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before saving this visit." };
  const { data: relationship, error: relationshipError } = await supabase.from("patient_relationships")
    .select("status,can_write").eq("patient_id", patientId).eq("user_id", user.id).maybeSingle();
  if (relationshipError || relationship?.status !== "active" || !relationship.can_write) return { status: "error", message: "Active write access is required to add a visit to this profile." };
  if (parsed.data.visibility === "sensitive_adolescent") {
    const { data: profile, error: profileError } = await supabase.from("patient_profiles").select("life_stage").eq("id", patientId).maybeSingle();
    if (profileError || profile?.life_stage !== "adolescent") return { status: "error", message: "Sensitive visibility is available only for an adolescent profile." };
  }
  const { error } = await supabase.from("hospital_visits").insert({
    patient_id: patientId,
    visit_date: new Date(localDateTimeToUtc(parsed.data.visitAt, parsed.data.visitAtOffset)).toISOString(),
    visit_type: parsed.data.visitType,
    facility_name: parsed.data.facilityName || null,
    provider_name: parsed.data.providerName || null,
    notes: parsed.data.notes || null,
    visibility: parsed.data.visibility,
    created_by: user.id,
  });
  if (error) return { status: "error", message: "The visit could not be saved. Check profile access and try again." };
  revalidatePath(`/account/patients/${patientId}`);
  return { status: "success", message: "Visit saved as an unverified patient or caregiver report." };
}

export async function createHospitalAdmission(patientId: string, _previous: CareLogFormState, formData: FormData): Promise<CareLogFormState> {
  const parsed = hospitalAdmissionSchema.safeParse({
    admittedAt: formData.get("admittedAt"), admittedAtOffset: formData.get("admittedAtOffset") ?? "0",
    dischargedAt: formData.get("dischargedAt") ?? "", dischargedAtOffset: formData.get("dischargedAtOffset") ?? "0",
    facilityName: formData.get("facilityName") ?? "", summary: formData.get("summary") ?? "",
    dischargeDocumentId: formData.get("dischargeDocumentId") ?? "",
    visibility: formData.get("visibility") ?? "general",
  });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the admission details and try again." };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before saving this admission." };
  const { data: relationship, error: relationshipError } = await supabase.from("patient_relationships")
    .select("status,can_write").eq("patient_id", patientId).eq("user_id", user.id).maybeSingle();
  if (relationshipError || relationship?.status !== "active" || !relationship.can_write) return { status: "error", message: "Active write access is required to add an admission to this profile." };
  if (parsed.data.visibility === "sensitive_adolescent") {
    const { data: profile, error: profileError } = await supabase.from("patient_profiles").select("life_stage").eq("id", patientId).maybeSingle();
    if (profileError || profile?.life_stage !== "adolescent") return { status: "error", message: "Sensitive visibility is available only for an adolescent profile." };
  }
  if (parsed.data.dischargeDocumentId) {
    const { data: document, error: documentError } = await supabase.from("medical_documents").select("id")
      .eq("id", parsed.data.dischargeDocumentId).eq("patient_id", patientId).eq("upload_status", "uploaded").eq("visibility", parsed.data.visibility).maybeSingle();
    if (documentError || !document) return { status: "error", message: "Choose an uploaded document from this patient profile." };
  }
  const { error } = await supabase.from("hospital_admissions").insert({
    patient_id: patientId,
    admitted_at: new Date(localDateTimeToUtc(parsed.data.admittedAt, parsed.data.admittedAtOffset)).toISOString(),
    discharged_at: parsed.data.dischargedAt ? new Date(localDateTimeToUtc(parsed.data.dischargedAt, parsed.data.dischargedAtOffset)).toISOString() : null,
    facility_name: parsed.data.facilityName || null,
    summary: parsed.data.summary || null,
    discharge_document_id: parsed.data.dischargeDocumentId || null,
    visibility: parsed.data.visibility,
    created_by: user.id,
  });
  if (error) return { status: "error", message: "The admission could not be saved. Check profile access and try again." };
  revalidatePath(`/account/patients/${patientId}`);
  return { status: "success", message: "Admission saved as an unverified patient or caregiver report." };
}

export async function createLaboratoryResult(patientId: string, _previous: CareLogFormState, formData: FormData): Promise<CareLogFormState> {
  const parsed = laboratoryResultSchema.safeParse({
    testName: formData.get("testName"), valueText: formData.get("valueText"), unit: formData.get("unit") ?? "",
    referenceRange: formData.get("referenceRange") ?? "", resultDate: formData.get("resultDate") ?? "",
    documentId: formData.get("documentId") ?? "", visibility: formData.get("visibility") ?? "general",
  });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the test result details and try again." };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before saving this test result." };
  const { data: relationship, error: relationshipError } = await supabase.from("patient_relationships")
    .select("status,can_write").eq("patient_id", patientId).eq("user_id", user.id).maybeSingle();
  if (relationshipError || relationship?.status !== "active" || !relationship.can_write) return { status: "error", message: "Active write access is required to add a test result to this profile." };
  if (parsed.data.visibility === "sensitive_adolescent") {
    const { data: profile, error: profileError } = await supabase.from("patient_profiles").select("life_stage").eq("id", patientId).maybeSingle();
    if (profileError || profile?.life_stage !== "adolescent") return { status: "error", message: "Sensitive visibility is available only for an adolescent profile." };
  }
  if (parsed.data.documentId) {
    const { data: document, error: documentError } = await supabase.from("medical_documents").select("id")
      .eq("id", parsed.data.documentId).eq("patient_id", patientId).eq("upload_status", "uploaded")
      .eq("document_type", "test_result").eq("visibility", parsed.data.visibility).maybeSingle();
    if (documentError || !document) return { status: "error", message: "Choose an uploaded test report from this profile with matching privacy." };
  }
  const { error } = await supabase.from("laboratory_results").insert({
    patient_id: patientId,
    test_name: parsed.data.testName,
    value_text: parsed.data.valueText,
    unit: parsed.data.unit || null,
    reference_range: parsed.data.referenceRange || null,
    result_date: parsed.data.resultDate || null,
    document_id: parsed.data.documentId || null,
    verification_status: "unverified",
    visibility: parsed.data.visibility,
    created_by: user.id,
  });
  if (error) return { status: "error", message: "The test result could not be saved. Check profile access and try again." };
  revalidatePath(`/account/patients/${patientId}`);
  return { status: "success", message: "Result saved as an unverified entry; MedVita does not interpret the value or range." };
}

export async function createMenstrualRecord(patientId: string, _previous: CareLogFormState, formData: FormData): Promise<CareLogFormState> {
  const parsed = menstrualSchema.safeParse({ patientId, periodStart: formData.get("periodStart"), periodEnd: formData.get("periodEnd") ?? "", flowNote: formData.get("flowNote") ?? "", symptomNote: formData.get("symptomNote") ?? "" });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the cycle notes and try again." };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before saving a private journal entry." };
  const [{ data: profile, error: profileError }, { data: relationship, error: relationshipError }] = await Promise.all([
    supabase.from("patient_profiles").select("id,life_stage").eq("id", patientId).maybeSingle(),
    supabase.from("patient_relationships").select("relationship_role,status,can_read,can_write").eq("patient_id", patientId).eq("user_id", user.id).maybeSingle(),
  ]);
  if (profileError || relationshipError || !profile || profile.life_stage !== "adolescent" || relationship?.relationship_role !== "patient" || relationship.status !== "active" || !relationship.can_read || !relationship.can_write) {
    return { status: "error", message: "Only the adolescent account with active write access can add private cycle notes." };
  }
  const { error } = await supabase.from("menstrual_records").insert({
    patient_id: patientId,
    period_start: parsed.data.periodStart,
    period_end: parsed.data.periodEnd || null,
    flow_note: parsed.data.flowNote || null,
    symptom_note: parsed.data.symptomNote || null,
    visibility: "sensitive_adolescent",
    created_by: user.id,
  });
  if (error) return { status: "error", message: "The private journal entry could not be saved. Check your access and try again." };
  revalidatePath(`/account/patients/${patientId}`);
  return { status: "success", message: "Private cycle note saved. It remains subject to the profile's consent settings." };
}

export async function createUrinationRecord(patientId: string, _previous: CareLogFormState, formData: FormData): Promise<CareLogFormState> {
  const parsed = urinationSchema.safeParse({ patientId, urinationType: formData.get("urinationType"), count: formData.get("count"), volumeMl: formData.get("volumeMl") ?? "", notes: formData.get("notes") ?? "" });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the urination log and try again." };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before saving a care log." };
  const [{ data: profile, error: profileError }, { data: relationship, error: relationshipError }] = await Promise.all([
    supabase.from("patient_profiles").select("id,life_stage").eq("id", patientId).maybeSingle(),
    supabase.from("patient_relationships").select("relationship_role,status,can_read,can_write").eq("patient_id", patientId).eq("user_id", user.id).maybeSingle(),
  ]);
  if (profileError || relationshipError || !profile || !["infant", "child"].includes(profile.life_stage) || relationship?.status !== "active" || !relationship.can_read || !relationship.can_write) return { status: "error", message: "Active write access to an infant or child profile is required." };
  const role = relationship.relationship_role;
  const source = role === "patient" ? "patient" : role === "doctor" ? "clinician" : "caregiver";
  const { error } = await supabase.from("urination_records").insert({ patient_id: patientId, urination_type: parsed.data.urinationType, count: parsed.data.count, volume_ml: parsed.data.volumeMl ? Number(parsed.data.volumeMl) : null, notes: parsed.data.notes || null, source, verification_status: "unverified", created_by: user.id });
  if (error) return { status: "error", message: "The care log could not be saved. Check your access and try again." };
  revalidatePath(`/account/patients/${patientId}`);
  return { status: "success", message: "Urination log saved as an unverified report." };
}

export async function createSleepRecord(patientId: string, _previous: CareLogFormState, formData: FormData): Promise<CareLogFormState> {
  const parsed = sleepSchema.safeParse({ patientId, sleepType: formData.get("sleepType"), startedAt: formData.get("startedAt"), startedAtOffset: formData.get("startedAtOffset") ?? "0", endedAt: formData.get("endedAt"), endedAtOffset: formData.get("endedAtOffset") ?? "0", notes: formData.get("notes") ?? "" });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the sleep times and try again." };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before saving a care log." };
  const [{ data: profile, error: profileError }, { data: relationship, error: relationshipError }] = await Promise.all([
    supabase.from("patient_profiles").select("id,life_stage").eq("id", patientId).maybeSingle(),
    supabase.from("patient_relationships").select("relationship_role,status,can_read,can_write").eq("patient_id", patientId).eq("user_id", user.id).maybeSingle(),
  ]);
  if (profileError || relationshipError || !profile || !["infant", "child"].includes(profile.life_stage) || relationship?.status !== "active" || !relationship.can_read || !relationship.can_write) return { status: "error", message: "Active write access to an infant or child profile is required." };
  const role = relationship.relationship_role;
  const source = role === "patient" ? "patient" : role === "doctor" ? "clinician" : "caregiver";
  const { error } = await supabase.from("sleep_records").insert({ patient_id: patientId, sleep_type: parsed.data.sleepType, started_at: new Date(localDateTimeToUtc(parsed.data.startedAt, parsed.data.startedAtOffset)).toISOString(), ended_at: new Date(localDateTimeToUtc(parsed.data.endedAt, parsed.data.endedAtOffset)).toISOString(), notes: parsed.data.notes || null, source, verification_status: "unverified", created_by: user.id });
  if (error) return { status: "error", message: "The sleep log could not be saved. Check your access and try again." };
  revalidatePath(`/account/patients/${patientId}`);
  return { status: "success", message: "Sleep log saved as an unverified report." };
}

export async function createVaccinationRecord(patientId: string, _previous: CareLogFormState, formData: FormData): Promise<CareLogFormState> {
  const parsed = vaccinationSchema.safeParse({
    patientId,
    vaccineName: formData.get("vaccineName"),
    doseLabel: formData.get("doseLabel") ?? "",
    status: formData.get("status"),
    dueOn: formData.get("dueOn") ?? "",
    reminderEnabled: formData.get("reminderEnabled") === "on" ? "on" : "off",
    dueTimezone: formData.get("dueTimezone") ?? "UTC",
    administeredOn: formData.get("administeredOn") ?? "",
    documentId: formData.get("documentId") ?? "",
    notes: formData.get("notes") ?? "",
  });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the vaccination details and try again." };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before saving a vaccination record." };
  const [{ data: profile, error: profileError }, { data: relationship, error: relationshipError }] = await Promise.all([
    supabase.from("patient_profiles").select("id,life_stage").eq("id", patientId).maybeSingle(),
    supabase.from("patient_relationships").select("relationship_role,status,can_read,can_write").eq("patient_id", patientId).eq("user_id", user.id).maybeSingle(),
  ]);
  if (profileError || relationshipError || !profile || !["infant", "child"].includes(profile.life_stage) || relationship?.status !== "active" || !relationship.can_read || !relationship.can_write) return { status: "error", message: "Active write access to an infant or child profile is required." };
  if (parsed.data.documentId) {
    const { data: document, error: documentError } = await supabase.from("medical_documents").select("id").eq("id", parsed.data.documentId).eq("patient_id", patientId).maybeSingle();
    if (documentError || !document) return { status: "error", message: "Choose a document linked to this child profile." };
  }
  const role = relationship.relationship_role;
  const source = role === "patient" ? "patient" : role === "doctor" ? "clinician" : "caregiver";
  const { error } = await supabase.from("vaccination_records").insert({
    patient_id: patientId,
    vaccine_name: parsed.data.vaccineName,
    dose_label: parsed.data.doseLabel || null,
    status: parsed.data.status,
    due_on: parsed.data.dueOn || null,
    reminder_enabled: parsed.data.status === "planned" && parsed.data.reminderEnabled === "on",
    reminder_timezone: parsed.data.dueTimezone,
    administered_on: parsed.data.administeredOn || null,
    document_id: parsed.data.documentId || null,
    notes: parsed.data.notes || null,
    source,
    verification_status: "unverified",
    created_by: user.id,
  });
  if (error) return { status: "error", message: "The vaccination record could not be saved. Check your access and try again." };
  revalidatePath(`/account/patients/${patientId}`);
  return { status: "success", message: "Vaccination record saved as an unverified caregiver entry." };
}

export async function createDevelopmentalMilestone(patientId: string, _previous: CareLogFormState, formData: FormData): Promise<CareLogFormState> {
  const parsed = milestoneSchema.safeParse({
    patientId,
    milestoneName: formData.get("milestoneName"),
    domain: formData.get("domain"),
    status: formData.get("status"),
    recordedOn: formData.get("recordedOn"),
    followUpOn: formData.get("followUpOn") ?? "",
    reminderEnabled: formData.get("reminderEnabled") === "on" ? "on" : "off",
    reminderTimezone: formData.get("reminderTimezone") ?? "UTC",
    notes: formData.get("notes") ?? "",
  });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the observation and try again." };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before saving a milestone observation." };
  const [{ data: profile, error: profileError }, { data: relationship, error: relationshipError }] = await Promise.all([
    supabase.from("patient_profiles").select("id,life_stage").eq("id", patientId).maybeSingle(),
    supabase.from("patient_relationships").select("relationship_role,status,can_read,can_write").eq("patient_id", patientId).eq("user_id", user.id).maybeSingle(),
  ]);
  if (profileError || relationshipError || !profile || !["infant", "child"].includes(profile.life_stage) || relationship?.status !== "active" || !relationship.can_read || !relationship.can_write) return { status: "error", message: "Active write access to an infant or child profile is required." };
  const role = relationship.relationship_role;
  const source = role === "patient" ? "patient" : role === "doctor" ? "clinician" : "caregiver";
  const { error } = await supabase.from("developmental_milestones").insert({
    patient_id: patientId,
    milestone_name: parsed.data.milestoneName,
    domain: parsed.data.domain,
    status: parsed.data.status,
    recorded_on: parsed.data.recordedOn,
    follow_up_on: parsed.data.followUpOn || null,
    reminder_enabled: parsed.data.status === "follow_up" && parsed.data.reminderEnabled === "on",
    reminder_timezone: parsed.data.reminderTimezone,
    notes: parsed.data.notes || null,
    source,
    verification_status: "unverified",
    created_by: user.id,
  });
  if (error) return { status: "error", message: "The milestone observation could not be saved. Check your access and try again." };
  revalidatePath(`/account/patients/${patientId}`);
  return { status: "success", message: "Observation saved as an unverified caregiver entry." };
}

function isStructuredRecordAllowedForStage(recordType: StructuredRecordType, lifeStage: string) {
  if (recordType === "symptom") return ["infant", "child", "adolescent", "adult", "senior"].includes(lifeStage);
  if (recordType === "medical_condition" || recordType === "vital") return ["adult", "senior", "infant", "child"].includes(lifeStage);
  if (recordType === "menstrual") return lifeStage === "adolescent";
  return ["infant", "child"].includes(lifeStage);
}

async function getStructuredRecordEditor(patientId: string) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { ok: false as const, message: "Sign in again before changing this record." };
  const [{ data: profile, error: profileError }, { data: relationship, error: relationshipError }] = await Promise.all([
    supabase.from("patient_profiles").select("id,life_stage").eq("id", patientId).maybeSingle(),
    supabase.from("patient_relationships").select("relationship_role,status,can_read,can_write").eq("patient_id", patientId).eq("user_id", user.id).maybeSingle(),
  ]);
  if (profileError || relationshipError || !profile || relationship?.status !== "active" || !relationship.can_read || !relationship.can_write) {
    return { ok: false as const, message: "Active write access to this profile is required." };
  }
  return { ok: true as const, supabase, user, profile, relationship };
}

export async function updateStructuredHealthRecord(_previous: CareLogFormState, formData: FormData): Promise<CareLogFormState> {
  const values = Object.fromEntries(formData.entries());
  if (values.recordType === "vaccination") values.reminder_enabled = formData.get("reminder_enabled") === "on" ? "true" : "false";
  if (values.recordType === "developmental") values.reminder_enabled = formData.get("reminder_enabled") === "on" ? "true" : "false";
  const parsed = structuredRecordUpdateSchema.safeParse(values);
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the record details and try again." };
  const edit = await getStructuredRecordEditor(parsed.data.patientId);
  if (!edit.ok) return { status: "error", message: edit.message };
  if (!isStructuredRecordAllowedForStage(parsed.data.recordType, edit.profile.life_stage)) return { status: "error", message: "This record type does not apply to the selected profile stage." };
  if (parsed.data.recordType === "menstrual" && edit.relationship.relationship_role !== "patient") return { status: "error", message: "Only the adolescent account can change private cycle notes." };

  let failed = false;
  switch (parsed.data.recordType) {
    case "symptom": {
      const { error, data } = await edit.supabase.from("symptom_observations").update({ symptom: parsed.data.symptom, severity: parsed.data.severity, notes: parsed.data.notes }).eq("id", parsed.data.recordId).eq("patient_id", parsed.data.patientId).eq("created_by", edit.user.id).select("id").maybeSingle();
      failed = Boolean(error || !data); break;
    }
    case "medical_condition": {
      if (!["adult", "senior"].includes(edit.profile.life_stage)) return { status: "error", message: "Condition notes can be changed on adult or senior profiles." };
      const { error, data } = await edit.supabase.from("medical_conditions").update({ name: parsed.data.name, status: parsed.data.status, diagnosed_on: parsed.data.diagnosed_on || null, notes: parsed.data.notes }).eq("id", parsed.data.recordId).eq("patient_id", parsed.data.patientId).eq("created_by", edit.user.id).eq("verification_status", "unverified").select("id").maybeSingle();
      failed = Boolean(error || !data); break;
    }
    case "vital": {
      const allowed = ["adult", "senior"].includes(edit.profile.life_stage) || (["infant", "child"].includes(edit.profile.life_stage) && parsed.data.vital_type === "temperature");
      if (!allowed) return { status: "error", message: "Child profiles can only change temperature records; adult and senior profiles can change their own readings." };
      const { error, data } = await edit.supabase.from("vitals").update({ value: parsed.data.value }).eq("id", parsed.data.recordId).eq("patient_id", parsed.data.patientId).eq("created_by", edit.user.id).eq("vital_type", parsed.data.vital_type).eq("verification_status", "unverified").select("id").maybeSingle();
      failed = Boolean(error || !data); break;
    }
    case "feeding": {
      const { error, data } = await edit.supabase.from("feeding_records").update({ feeding_type: parsed.data.feeding_type, quantity_ml: parsed.data.quantity_ml, duration_minutes: parsed.data.duration_minutes, notes: parsed.data.notes }).eq("id", parsed.data.recordId).eq("patient_id", parsed.data.patientId).eq("created_by", edit.user.id).select("id").maybeSingle();
      failed = Boolean(error || !data); break;
    }
    case "bowel": {
      const { error, data } = await edit.supabase.from("bowel_movement_records").update({ consistency: parsed.data.consistency, color: parsed.data.color, notes: parsed.data.notes }).eq("id", parsed.data.recordId).eq("patient_id", parsed.data.patientId).eq("created_by", edit.user.id).select("id").maybeSingle();
      failed = Boolean(error || !data); break;
    }
    case "vomiting": {
      const { error, data } = await edit.supabase.from("vomiting_records").update({ count: parsed.data.count, associated_notes: parsed.data.associated_notes }).eq("id", parsed.data.recordId).eq("patient_id", parsed.data.patientId).eq("created_by", edit.user.id).select("id").maybeSingle();
      failed = Boolean(error || !data); break;
    }
    case "growth": {
      const { error, data } = await edit.supabase.from("growth_records").update({ weight_kg: parsed.data.weight_kg, height_cm: parsed.data.height_cm, head_circumference_cm: parsed.data.head_circumference_cm }).eq("id", parsed.data.recordId).eq("patient_id", parsed.data.patientId).eq("created_by", edit.user.id).select("id").maybeSingle();
      failed = Boolean(error || !data); break;
    }
    case "urination": {
      const { error, data } = await edit.supabase.from("urination_records").update({ urination_type: parsed.data.urination_type, count: parsed.data.count, volume_ml: parsed.data.volume_ml, notes: parsed.data.notes }).eq("id", parsed.data.recordId).eq("patient_id", parsed.data.patientId).eq("created_by", edit.user.id).eq("verification_status", "unverified").select("id").maybeSingle();
      failed = Boolean(error || !data); break;
    }
    case "sleep": {
      const { error, data } = await edit.supabase.from("sleep_records").update({ sleep_type: parsed.data.sleep_type, notes: parsed.data.notes }).eq("id", parsed.data.recordId).eq("patient_id", parsed.data.patientId).eq("created_by", edit.user.id).eq("verification_status", "unverified").select("id").maybeSingle();
      failed = Boolean(error || !data); break;
    }
    case "vaccination": {
      const { error, data } = await edit.supabase.from("vaccination_records").update({ vaccine_name: parsed.data.vaccine_name, dose_label: parsed.data.dose_label, status: parsed.data.status, due_on: parsed.data.due_on || null, administered_on: parsed.data.administered_on || null, reminder_enabled: parsed.data.reminder_enabled === "true", notes: parsed.data.notes }).eq("id", parsed.data.recordId).eq("patient_id", parsed.data.patientId).eq("created_by", edit.user.id).eq("verification_status", "unverified").select("id").maybeSingle();
      failed = Boolean(error || !data); break;
    }
    case "developmental": {
      const { error, data } = await edit.supabase.from("developmental_milestones").update({ milestone_name: parsed.data.milestone_name, domain: parsed.data.domain, status: parsed.data.status, recorded_on: parsed.data.recorded_on, follow_up_on: parsed.data.follow_up_on || null, reminder_enabled: parsed.data.reminder_enabled === "true", notes: parsed.data.notes }).eq("id", parsed.data.recordId).eq("patient_id", parsed.data.patientId).eq("created_by", edit.user.id).eq("verification_status", "unverified").select("id").maybeSingle();
      failed = Boolean(error || !data); break;
    }
    case "menstrual": {
      const { error, data } = await edit.supabase.from("menstrual_records").update({ period_start: parsed.data.period_start || null, period_end: parsed.data.period_end || null, flow_note: parsed.data.flow_note, symptom_note: parsed.data.symptom_note }).eq("id", parsed.data.recordId).eq("patient_id", parsed.data.patientId).eq("created_by", edit.user.id).select("id").maybeSingle();
      failed = Boolean(error || !data); break;
    }
  }
  if (failed) return { status: "error", message: "This record is unavailable, belongs to another author, or cannot be changed under current access and consent." };
  revalidatePath(`/account/patients/${parsed.data.patientId}`);
  revalidatePath(`/account/patients/${parsed.data.patientId}/reports`);
  return { status: "success", message: "Your changes were saved. The activity history records the change." };
}

export async function deleteStructuredHealthRecord(_previous: CareLogFormState, formData: FormData): Promise<CareLogFormState> {
  const parsed = structuredRecordDeleteSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { status: "error", message: "Choose a valid record and try again." };
  const edit = await getStructuredRecordEditor(parsed.data.patientId);
  if (!edit.ok) return { status: "error", message: edit.message };
  if (!isStructuredRecordAllowedForStage(parsed.data.recordType, edit.profile.life_stage)) return { status: "error", message: "This record type does not apply to the selected profile stage." };
  if (parsed.data.recordType === "menstrual" && edit.relationship.relationship_role !== "patient") return { status: "error", message: "Only the adolescent account can remove private cycle notes." };

  let failed = false;
  switch (parsed.data.recordType) {
    case "symptom": { const { error, data } = await edit.supabase.from("symptom_observations").delete().eq("id", parsed.data.recordId).eq("patient_id", parsed.data.patientId).eq("created_by", edit.user.id).select("id").maybeSingle(); failed = Boolean(error || !data); break; }
    case "medical_condition": { if (!["adult", "senior"].includes(edit.profile.life_stage)) return { status: "error", message: "Condition notes can be removed from adult or senior profiles." }; const { error, data } = await edit.supabase.from("medical_conditions").delete().eq("id", parsed.data.recordId).eq("patient_id", parsed.data.patientId).eq("created_by", edit.user.id).eq("verification_status", "unverified").select("id").maybeSingle(); failed = Boolean(error || !data); break; }
    case "vital": { const child = ["infant", "child"].includes(edit.profile.life_stage); const { error, data } = await edit.supabase.from("vitals").delete().eq("id", parsed.data.recordId).eq("patient_id", parsed.data.patientId).eq("created_by", edit.user.id).eq("verification_status", "unverified").match(child ? { vital_type: "temperature" } : {}).select("id").maybeSingle(); failed = Boolean(error || !data); break; }
    case "feeding": { const { error, data } = await edit.supabase.from("feeding_records").delete().eq("id", parsed.data.recordId).eq("patient_id", parsed.data.patientId).eq("created_by", edit.user.id).select("id").maybeSingle(); failed = Boolean(error || !data); break; }
    case "bowel": { const { error, data } = await edit.supabase.from("bowel_movement_records").delete().eq("id", parsed.data.recordId).eq("patient_id", parsed.data.patientId).eq("created_by", edit.user.id).select("id").maybeSingle(); failed = Boolean(error || !data); break; }
    case "vomiting": { const { error, data } = await edit.supabase.from("vomiting_records").delete().eq("id", parsed.data.recordId).eq("patient_id", parsed.data.patientId).eq("created_by", edit.user.id).select("id").maybeSingle(); failed = Boolean(error || !data); break; }
    case "growth": { const { error, data } = await edit.supabase.from("growth_records").delete().eq("id", parsed.data.recordId).eq("patient_id", parsed.data.patientId).eq("created_by", edit.user.id).select("id").maybeSingle(); failed = Boolean(error || !data); break; }
    case "urination": { const { error, data } = await edit.supabase.from("urination_records").delete().eq("id", parsed.data.recordId).eq("patient_id", parsed.data.patientId).eq("created_by", edit.user.id).eq("verification_status", "unverified").select("id").maybeSingle(); failed = Boolean(error || !data); break; }
    case "sleep": { const { error, data } = await edit.supabase.from("sleep_records").delete().eq("id", parsed.data.recordId).eq("patient_id", parsed.data.patientId).eq("created_by", edit.user.id).eq("verification_status", "unverified").select("id").maybeSingle(); failed = Boolean(error || !data); break; }
    case "vaccination": { const { error, data } = await edit.supabase.from("vaccination_records").delete().eq("id", parsed.data.recordId).eq("patient_id", parsed.data.patientId).eq("created_by", edit.user.id).eq("verification_status", "unverified").select("id").maybeSingle(); failed = Boolean(error || !data); break; }
    case "developmental": { const { error, data } = await edit.supabase.from("developmental_milestones").delete().eq("id", parsed.data.recordId).eq("patient_id", parsed.data.patientId).eq("created_by", edit.user.id).eq("verification_status", "unverified").select("id").maybeSingle(); failed = Boolean(error || !data); break; }
    case "menstrual": { const { error, data } = await edit.supabase.from("menstrual_records").delete().eq("id", parsed.data.recordId).eq("patient_id", parsed.data.patientId).eq("created_by", edit.user.id).select("id").maybeSingle(); failed = Boolean(error || !data); break; }
  }
  if (failed) return { status: "error", message: "This record is unavailable, belongs to another author, or cannot be changed under current access and consent." };
  revalidatePath(`/account/patients/${parsed.data.patientId}`);
  revalidatePath(`/account/patients/${parsed.data.patientId}/reports`);
  return { status: "success", message: "Your record was removed. The profile activity history retains a removal event." };
}

export async function createAppointment(patientId: string, _previous: AppointmentFormState, formData: FormData): Promise<AppointmentFormState> {
  const parsed = appointmentSchema.safeParse({
    patientId,
    eventType: formData.get("eventType") ?? "doctor_appointment",
    title: formData.get("title"),
    startsAt: formData.get("startsAt"),
    startsAtOffset: formData.get("startsAtOffset") ?? "0",
    endsAt: formData.get("endsAt") ?? "",
    endsAtOffset: formData.get("endsAtOffset") ?? "0",
    location: formData.get("location") ?? "",
    notes: formData.get("notes") ?? "",
  });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the appointment details and try again." };

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before adding an appointment." };

  const { data: relationship, error: relationshipError } = await supabase.from("patient_relationships")
    .select("relationship_role,status,can_read,can_write")
    .eq("patient_id", parsed.data.patientId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (relationshipError || relationship?.status !== "active" || !relationship.can_read || !relationship.can_write) {
    return { status: "error", message: "You do not have active write access to this profile." };
  }
  const apptQuota = await checkPatientQuota(supabase, user.id, parsed.data.patientId, "appointment");
  if (!apptQuota.allowed) {
    return { status: "error", message: `Care Free supports up to ${apptQuota.limit} appointments per profile. Upgrade to Family Plus in Billing & Plans for unlimited calendar scheduling.` };
  }

  const { error } = await supabase.from("appointments").insert({
    patient_id: parsed.data.patientId,
    event_type: parsed.data.eventType,
    title: parsed.data.title,
    starts_at: new Date(localDateTimeToUtc(parsed.data.startsAt, parsed.data.startsAtOffset)).toISOString(),
    ends_at: parsed.data.endsAt ? new Date(localDateTimeToUtc(parsed.data.endsAt, parsed.data.endsAtOffset)).toISOString() : null,
    location: parsed.data.location || null,
    notes: parsed.data.notes || null,
    status: "scheduled",
    source: relationship.relationship_role === "patient" ? "patient" : relationship.relationship_role === "doctor" ? "clinician" : "caregiver",
    created_by: user.id,
    visibility: "general",
  });

  if (error) return { status: "error", message: "The appointment could not be saved. Check your access and try again." };
  revalidatePath(`/account/patients/${parsed.data.patientId}`);
  return { status: "success", message: "Appointment saved." };
}

export async function createCalendarAppointment(_previous: AppointmentFormState, formData: FormData): Promise<AppointmentFormState> {
  const patientId = String(formData.get("patientId") ?? "");
  const result = await createAppointment(patientId, _previous, formData);
  if (result.status === "success") revalidatePath("/account/calendar");
  return result;
}

export async function updateAppointment(patientId: string, appointmentId: string, _previous: AppointmentFormState, formData: FormData): Promise<AppointmentFormState> {
  const parsed = appointmentSchema.safeParse({
    patientId, eventType: formData.get("eventType"), title: formData.get("title"),
    startsAt: formData.get("startsAt"), startsAtOffset: formData.get("startsAtOffset") ?? "0",
    endsAt: formData.get("endsAt") ?? "", endsAtOffset: formData.get("endsAtOffset") ?? "0",
    location: formData.get("location") ?? "", notes: formData.get("notes") ?? "",
  });
  if (!parsed.success || !z.string().uuid().safeParse(appointmentId).success) return { status: "error", message: parsed.success ? "Choose a valid appointment." : parsed.error.issues[0]?.message ?? "Check the appointment details and try again." };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before editing this appointment." };
  const { data: relationship, error: relationshipError } = await supabase.from("patient_relationships").select("status,can_read,can_write").eq("patient_id", patientId).eq("user_id", user.id).maybeSingle();
  if (relationshipError || relationship?.status !== "active" || !relationship.can_read || !relationship.can_write) return { status: "error", message: "You do not have active write access to this profile." };
  const { data, error } = await supabase.from("appointments").update({
    event_type: parsed.data.eventType, title: parsed.data.title,
    starts_at: new Date(localDateTimeToUtc(parsed.data.startsAt, parsed.data.startsAtOffset)).toISOString(),
    ends_at: parsed.data.endsAt ? new Date(localDateTimeToUtc(parsed.data.endsAt, parsed.data.endsAtOffset)).toISOString() : null,
    location: parsed.data.location || null, notes: parsed.data.notes || null,
  }).eq("id", appointmentId).eq("patient_id", patientId).select("id").maybeSingle();
  if (error || !data) return { status: "error", message: "This appointment could not be updated. Check your access and try again." };
  revalidatePath("/account/calendar");
  revalidatePath(`/account/patients/${patientId}`);
  return { status: "success", message: "Appointment updated." };
}

export async function deleteAppointment(patientId: string, appointmentId: string, _previous: AppointmentFormState, _formData: FormData): Promise<AppointmentFormState> {
  void _previous;
  void _formData;
  if (!z.string().uuid().safeParse(patientId).success || !z.string().uuid().safeParse(appointmentId).success) return { status: "error", message: "Choose a valid appointment." };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before removing this appointment." };
  const { data: relationship, error: relationshipError } = await supabase.from("patient_relationships").select("status,can_read,can_write").eq("patient_id", patientId).eq("user_id", user.id).maybeSingle();
  if (relationshipError || relationship?.status !== "active" || !relationship.can_read || !relationship.can_write) return { status: "error", message: "You do not have active write access to this profile." };
  const { data, error } = await supabase.from("appointments").delete().eq("id", appointmentId).eq("patient_id", patientId).select("id").maybeSingle();
  if (error || !data) return { status: "error", message: "This appointment could not be removed. Check your access and try again." };
  revalidatePath("/account/calendar");
  revalidatePath(`/account/patients/${patientId}`);
  return { status: "success", message: "Appointment removed." };
}

export async function createMedication(patientId: string, _previous: MedicationFormState, formData: FormData): Promise<MedicationFormState> {
  const parsed = medicationSchema.safeParse({
    patientId,
    medicineName: formData.get("medicineName"),
    genericName: formData.get("genericName") ?? "",
    strength: formData.get("strength") ?? "",
    route: formData.get("route") ?? "",
    instructions: formData.get("instructions") ?? "",
    status: formData.get("status"),
    visibility: formData.get("visibility"),
  });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the medicine details and try again." };

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before adding a medicine note." };

  const [{ data: profile, error: profileError }, { data: relationship, error: relationshipError }] = await Promise.all([
    supabase.from("patient_profiles").select("id,life_stage").eq("id", parsed.data.patientId).maybeSingle(),
    supabase.from("patient_relationships").select("relationship_role,status,can_read,can_write").eq("patient_id", parsed.data.patientId).eq("user_id", user.id).maybeSingle(),
  ]);
  if (profileError || relationshipError || !profile || relationship?.status !== "active" || !relationship.can_read || !relationship.can_write) {
    return { status: "error", message: "You do not have active write access to this profile." };
  }
  if (parsed.data.visibility === "sensitive_adolescent" && profile.life_stage !== "adolescent") {
    return { status: "error", message: "Sensitive adolescent medicine notes can only be added to an adolescent profile." };
  }
  const medQuota = await checkPatientQuota(supabase, user.id, parsed.data.patientId, "medication");
  if (!medQuota.allowed) {
    return { status: "error", message: `Care Free supports up to ${medQuota.limit} active medication entries per profile. Upgrade to Family Plus in Billing & Plans for unlimited tracking.` };
  }

  const { error } = await supabase.from("medication_records").insert({
    patient_id: parsed.data.patientId,
    medicine_name: parsed.data.medicineName,
    generic_name: parsed.data.genericName || null,
    strength: parsed.data.strength || null,
    route: parsed.data.route || null,
    instructions: parsed.data.instructions || null,
    status: parsed.data.status,
    visibility: parsed.data.visibility,
    created_by: user.id,
  });

  if (error) return { status: "error", message: "The medicine note could not be saved. Check your access and try again." };
  revalidatePath(`/account/patients/${parsed.data.patientId}`);
  return { status: "success", message: "Medicine note saved as unverified." };
}

export async function updateMedicationDetails(patientId: string, medicationId: string, _previous: MedicationFormState, formData: FormData): Promise<MedicationFormState> {
  const parsed = medicationDetailsSchema.safeParse({ patientId, medicineName: formData.get("medicineName"), genericName: formData.get("genericName") ?? "", strength: formData.get("strength") ?? "", route: formData.get("route") ?? "", instructions: formData.get("instructions") ?? "" });
  if (!parsed.success || !z.string().uuid().safeParse(medicationId).success) return { status: "error", message: parsed.success ? "Choose a valid medicine note." : parsed.error.issues[0]?.message ?? "Check the medicine details and try again." };

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before editing this medicine note." };
  const { data: relationship, error: relationshipError } = await supabase.from("patient_relationships").select("status,can_read,can_write").eq("patient_id", patientId).eq("user_id", user.id).maybeSingle();
  if (relationshipError || relationship?.status !== "active" || !relationship.can_read || !relationship.can_write) return { status: "error", message: "You do not have active write access to this profile." };
  const { data: medication, error: medicationError } = await supabase.from("medication_records").select("id,created_by").eq("id", medicationId).eq("patient_id", patientId).maybeSingle();
  if (medicationError || !medication || medication.created_by !== user.id) return { status: "error", message: "Only the person who entered this medicine note can edit its details." };
  const { data, error } = await supabase.from("medication_records").update({
    medicine_name: parsed.data.medicineName,
    generic_name: parsed.data.genericName || null,
    strength: parsed.data.strength || null,
    route: parsed.data.route || null,
    instructions: parsed.data.instructions || null,
  }).eq("id", medicationId).eq("patient_id", patientId).eq("created_by", user.id).select("id").maybeSingle();
  if (error || !data) return { status: "error", message: "This medicine note could not be updated. Check your access and try again." };
  revalidatePath(`/account/patients/${patientId}`);
  return { status: "success", message: "Medicine note details updated. Its status and recorded history were kept." };
}

export async function createMedicationSchedule(patientId: string, _previous: MedicationFormState, formData: FormData): Promise<MedicationFormState> {
  const parsed = medicationScheduleSchema.safeParse({ patientId, medicationId: formData.get("medicationId"), frequency: formData.get("frequency"), administrationTimes: formData.get("administrationTimes") ?? "", startsOn: formData.get("startsOn") ?? "", endsOn: formData.get("endsOn") ?? "", reminderEnabled: formData.get("reminderEnabled") ?? "false", reminderTimezone: formData.get("reminderTimezone") ?? "UTC", reminderDays: formData.getAll("reminderDays") });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the schedule details and try again." };
  const times = parsed.data.administrationTimes ? parsed.data.administrationTimes.split(",").map((time) => time.trim()) : [];
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before adding a medicine schedule." };
  const [{ data: relationship, error: relationshipError }, { data: medication, error: medicationError }] = await Promise.all([
    supabase.from("patient_relationships").select("status,can_read,can_write").eq("patient_id", patientId).eq("user_id", user.id).maybeSingle(),
    supabase.from("medication_records").select("id,status,visibility").eq("id", parsed.data.medicationId).eq("patient_id", patientId).maybeSingle(),
  ]);
  if (relationshipError || relationship?.status !== "active" || !relationship.can_read || !relationship.can_write) return { status: "error", message: "You do not have active write access to this profile." };
  if (medicationError || !medication || medication.status !== "active") return { status: "error", message: "Choose a current medicine note for this profile." };
  const { error } = await supabase.from("medication_schedules").insert({ patient_id: patientId, medication_id: medication.id, frequency: parsed.data.frequency, administration_times: times, starts_on: parsed.data.startsOn || null, ends_on: parsed.data.endsOn || null, reminder_enabled: parsed.data.reminderEnabled === "true", reminder_timezone: parsed.data.reminderTimezone, reminder_days: parsed.data.reminderDays.length ? parsed.data.reminderDays : [0, 1, 2, 3, 4, 5, 6], status: "active", visibility: medication.visibility, created_by: user.id });
  if (error) return { status: "error", message: "The medicine schedule could not be saved. Check your access and try again." };
  revalidatePath(`/account/patients/${patientId}`);
  return { status: "success", message: parsed.data.reminderEnabled === "true" ? "Schedule saved. Generic in-app reminders will follow the times and days you selected." : "Schedule saved from the entered care plan. Reminders are off for this schedule." };
}

export async function logMedicationAdministration(patientId: string, _previous: MedicationFormState, formData: FormData): Promise<MedicationFormState> {
  const parsed = medicationAdministrationSchema.safeParse({ patientId, medicationId: formData.get("medicationId"), scheduleId: formData.get("scheduleId") ?? "", status: formData.get("status"), administeredAt: formData.get("administeredAt"), administeredAtOffset: formData.get("administeredAtOffset") ?? "0", notes: formData.get("notes") ?? "" });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the medicine log and try again." };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before logging medicine." };
  const [{ data: relationship, error: relationshipError }, { data: medication, error: medicationError }] = await Promise.all([
    supabase.from("patient_relationships").select("status,can_read,can_write").eq("patient_id", patientId).eq("user_id", user.id).maybeSingle(),
    supabase.from("medication_records").select("id,visibility").eq("id", parsed.data.medicationId).eq("patient_id", patientId).maybeSingle(),
  ]);
  if (relationshipError || relationship?.status !== "active" || !relationship.can_read || !relationship.can_write) return { status: "error", message: "You do not have active write access to this profile." };
  if (medicationError || !medication) return { status: "error", message: "Choose a medicine note from this profile." };
  if (parsed.data.scheduleId) {
    const { data: schedule, error: scheduleError } = await supabase.from("medication_schedules").select("id,status").eq("id", parsed.data.scheduleId).eq("patient_id", patientId).eq("medication_id", medication.id).maybeSingle();
    if (scheduleError || !schedule || schedule.status !== "active") return { status: "error", message: "Choose an active schedule linked to this medicine and profile." };
  }
  const { error } = await supabase.from("medication_administration_logs").insert({ patient_id: patientId, medication_id: medication.id, schedule_id: parsed.data.scheduleId || null, status: parsed.data.status, administered_at: new Date(localDateTimeToUtc(parsed.data.administeredAt, parsed.data.administeredAtOffset)).toISOString(), recorded_by: user.id, notes: parsed.data.notes || null, visibility: medication.visibility });
  if (error) return { status: "error", message: "The medicine log could not be saved. Check your access and try again." };
  revalidatePath(`/account/patients/${patientId}`);
  return { status: "success", message: "Medicine log saved as a patient or caregiver report." };
}

export async function updateMedicationStatus(patientId: string, _previous: MedicationStatusFormState, formData: FormData): Promise<MedicationStatusFormState> {
  const parsed = medicationStatusSchema.safeParse({
    patientId,
    medicationId: formData.get("medicationId"),
    status: formData.get("status"),
  });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the medicine note and try again." };

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before updating this medicine note." };

  const { data: relationship, error: relationshipError } = await supabase.from("patient_relationships")
    .select("status,can_read,can_write")
    .eq("patient_id", parsed.data.patientId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (relationshipError || relationship?.status !== "active" || !relationship.can_read || !relationship.can_write) {
    return { status: "error", message: "You do not have active write access to this profile." };
  }

  const { data: medication, error: medicationError } = await supabase.from("medication_records")
    .select("id,created_by")
    .eq("id", parsed.data.medicationId)
    .eq("patient_id", parsed.data.patientId)
    .maybeSingle();
  if (medicationError || !medication || medication.created_by !== user.id) return { status: "error", message: "Only the person who entered this medicine note can change its status." };

  const { data, error } = await supabase.from("medication_records")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.medicationId)
    .eq("patient_id", parsed.data.patientId)
    .select("id")
    .maybeSingle();
  if (error || !data) return { status: "error", message: "This medicine note could not be updated. Check your access and try again." };

  if (parsed.data.status !== "active") {
    const { error: scheduleError } = await supabase.from("medication_schedules")
      .update({ status: "paused", reminder_enabled: false })
      .eq("patient_id", parsed.data.patientId)
      .eq("medication_id", parsed.data.medicationId)
      .eq("status", "active");
    if (scheduleError) {
      revalidatePath(`/account/patients/${parsed.data.patientId}`);
      return { status: "error", message: "The medicine status changed, but its schedule could not be paused. Review the schedule before using it." };
    }
  }

  revalidatePath(`/account/patients/${parsed.data.patientId}`);
  const statusMessage = parsed.data.status === "active" ? "Medicine note listed as current." : parsed.data.status === "historical" ? "Medicine note moved to history." : parsed.data.status === "discontinued" ? "Medicine note marked discontinued." : "Medicine note paused.";
  return { status: "success", message: statusMessage };
}

export async function deleteMedicationNote(patientId: string, medicationId: string, _previous: MedicationFormState, formData: FormData): Promise<MedicationFormState> {
  void _previous;
  const parsed = deleteMedicationSchema.safeParse({ patientId, medicationId });
  if (!parsed.success) return { status: "error", message: "Choose a valid medicine note." };
  if (formData.get("confirmRemove") !== "remove") return { status: "error", message: "Confirm that you want to remove this medicine note." };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before removing this medicine note." };
  const { data: relationship, error: relationshipError } = await supabase.from("patient_relationships")
    .select("status,can_read,can_write").eq("patient_id", parsed.data.patientId).eq("user_id", user.id).maybeSingle();
  if (relationshipError || relationship?.status !== "active" || !relationship.can_read || !relationship.can_write) {
    return { status: "error", message: "You do not have active write access to this profile." };
  }
  const { data: medication, error: medicationError } = await supabase.from("medication_records")
    .select("id,created_by,status").eq("id", parsed.data.medicationId).eq("patient_id", parsed.data.patientId).maybeSingle();
  if (medicationError || !medication || medication.created_by !== user.id) {
    return { status: "error", message: "Only the person who entered this medicine note can remove it." };
  }
  if (medication.status !== "discontinued" && medication.status !== "historical") {
    return { status: "error", message: "Mark this note discontinued or historical before removing it." };
  }
  const { data, error } = await supabase.from("medication_records").delete()
    .eq("id", parsed.data.medicationId).eq("patient_id", parsed.data.patientId).eq("created_by", user.id)
    .in("status", ["discontinued", "historical"]).select("id").maybeSingle();
  if (error?.code === "23503") {
    return { status: "error", message: "This note has a linked schedule or dose history, so it cannot be removed. Keep it in the medicine history instead." };
  }
  if (error || !data) return { status: "error", message: "This medicine note could not be removed. Check your access and try again." };
  revalidatePath(`/account/patients/${parsed.data.patientId}`);
  revalidatePath(`/account/patients/${parsed.data.patientId}/reports`);
  return { status: "success", message: "Medicine note removed. Notes with linked schedules or dose history are kept." };
}

export async function updateAppointmentStatus(patientId: string, _previous: AppointmentStatusFormState, formData: FormData): Promise<AppointmentStatusFormState> {
  const parsed = appointmentStatusSchema.safeParse({
    patientId,
    appointmentId: formData.get("appointmentId"),
    status: formData.get("status"),
  });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the appointment and try again." };

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before updating this appointment plan." };

  const { data: relationship, error: relationshipError } = await supabase.from("patient_relationships")
    .select("status,can_read,can_write")
    .eq("patient_id", parsed.data.patientId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (relationshipError || relationship?.status !== "active" || !relationship.can_read || !relationship.can_write) {
    return { status: "error", message: "You do not have active write access to this profile." };
  }

  const { data, error } = await supabase.from("appointments")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.appointmentId)
    .eq("patient_id", parsed.data.patientId)
    .select("id")
    .maybeSingle();
  if (error || !data) return { status: "error", message: "This appointment plan could not be updated. Check your access and try again." };

  revalidatePath(`/account/patients/${parsed.data.patientId}`);
  revalidatePath("/account/calendar");
  const message = parsed.data.status === "cancelled" ? "Plan marked canceled in this profile." : parsed.data.status === "completed" ? "Plan marked complete in this profile." : "Plan returned to the scheduled list.";
  return { status: "success", message };
}

export async function uploadPatientDocument(patientId: string, _previous: DocumentFormState, formData: FormData): Promise<DocumentFormState> {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { status: "error", message: "Choose a PDF, JPG, or PNG document." };
  if (file.size > 4 * 1024 * 1024) return { status: "error", message: "The file must be 4 MB or smaller." };
  if (!Object.hasOwn(documentMimeTypes, file.type) || !await hasMatchingFileSignature(file)) return { status: "error", message: "The file type does not match a supported PDF, JPG, or PNG file." };

  const parsed = documentSchema.safeParse({
    patientId,
    displayName: formData.get("displayName"),
    documentType: formData.get("documentType"),
    documentDate: formData.get("documentDate") ?? "",
    visibility: formData.get("visibility"),
  });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the document details and try again." };

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before uploading a document." };

  const uploadRate = checkRateLimit(`upload-doc:${user.id}`, 15, 60_000);
  if (!uploadRate.allowed) return { status: "error", message: "Too many uploads in a short period. Wait a minute and try again." };

  const [{ data: profile, error: profileError }, { data: relationship, error: relationshipError }] = await Promise.all([
    supabase.from("patient_profiles").select("id,life_stage").eq("id", parsed.data.patientId).maybeSingle(),
    supabase.from("patient_relationships").select("status,can_read,can_write").eq("patient_id", parsed.data.patientId).eq("user_id", user.id).maybeSingle(),
  ]);
  if (profileError || relationshipError || !profile || relationship?.status !== "active" || !relationship.can_read || !relationship.can_write) {
    return { status: "error", message: "You do not have active write access to this profile." };
  }
  if (parsed.data.visibility === "sensitive_adolescent" && profile.life_stage !== "adolescent") {
    return { status: "error", message: "Sensitive adolescent documents can only be added to an adolescent profile." };
  }
  const docQuota = await checkPatientQuota(supabase, user.id, parsed.data.patientId, "document");
  if (!docQuota.allowed) {
    return { status: "error", message: `Care Free supports up to ${docQuota.limit} uploaded documents per profile (25 MB). Upgrade to Family Plus in Billing & Plans for 5 GB encrypted storage.` };
  }

  const storagePath = `${parsed.data.patientId}/${parsed.data.visibility}/${randomUUID()}.${documentMimeTypes[file.type as keyof typeof documentMimeTypes]}`;
  const storage = supabase.storage.from("medical-documents");
  const { error: uploadError } = await storage.upload(storagePath, file, { contentType: file.type, upsert: false });
  if (uploadError) return { status: "error", message: "The file could not be uploaded. Check this profile’s document permissions and try again." };

  const { error: metadataError } = await supabase.from("medical_documents").insert({
    patient_id: parsed.data.patientId,
    storage_path: storagePath,
    document_type: parsed.data.documentType,
    display_name: parsed.data.displayName,
    document_date: parsed.data.documentDate || null,
    upload_status: "uploaded",
    verification_status: "unverified",
    uploaded_by: user.id,
    visibility: parsed.data.visibility,
  });
  if (metadataError) {
    await storage.remove([storagePath]);
    return { status: "error", message: "The document record could not be saved. Check your access and try again." };
  }

  revalidatePath(`/account/patients/${parsed.data.patientId}`);
  return { status: "success", message: "Document uploaded as an unverified file." };
}

export async function removePatientDocument(patientId: string, documentId: string, _previous: DocumentFormState, _formData: FormData): Promise<DocumentFormState> {
  void _previous;
  void _formData;
  const parsed = documentRemovalSchema.safeParse({ patientId, documentId });
  if (!parsed.success) return { status: "error", message: "Choose a valid document and try again." };

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before removing this file." };

  const [{ data: document, error: documentError }, { data: profile, error: profileError }, { data: relationship, error: relationshipError }] = await Promise.all([
    supabase.from("medical_documents").select("id,storage_path,uploaded_by,upload_status").eq("id", parsed.data.documentId).eq("patient_id", parsed.data.patientId).maybeSingle(),
    supabase.from("patient_profiles").select("created_by").eq("id", parsed.data.patientId).maybeSingle(),
    supabase.from("patient_relationships").select("status,can_read,can_write,relationship_role").eq("patient_id", parsed.data.patientId).eq("user_id", user.id).maybeSingle(),
  ]);
  if (documentError || profileError || relationshipError || !document || !profile
    || relationship?.status !== "active" || !relationship.can_read || !relationship.can_write) {
    return { status: "error", message: "This file could not be checked. Confirm you have active write access and try again." };
  }
  if (document.upload_status === "deleted") return { status: "success", message: "This file has already been removed." };
  if (document.upload_status !== "uploaded") return { status: "error", message: "Only a successfully uploaded file can be removed." };
  const isPatient = relationship.relationship_role === "patient";
  if (document.uploaded_by !== user.id && profile.created_by !== user.id && !isPatient) {
    return { status: "error", message: "Only the person who uploaded this file or the patient can remove it." };
  }

  const { error: extractionError } = await supabase.from("extracted_document_data").delete()
    .eq("document_id", document.id).eq("patient_id", parsed.data.patientId);
  if (extractionError) return { status: "error", message: "Saved OCR review text could not be removed. The original file is still available." };

  const { error: storageError } = await supabase.storage.from("medical-documents").remove([document.storage_path]);
  if (storageError) return { status: "error", message: "The private file could not be removed. Try again or contact support." };

  const { data: updated, error: updateError } = await supabase.from("medical_documents")
    .update({ upload_status: "deleted" }).eq("id", document.id).eq("patient_id", parsed.data.patientId)
    .eq("upload_status", "uploaded").select("id").maybeSingle();
  if (updateError || !updated) return { status: "error", message: "The file was removed, but its record could not be updated. Reload and retry to finish cleanup." };

  revalidatePath(`/account/patients/${parsed.data.patientId}`);
  revalidatePath(`/account/patients/${parsed.data.patientId}/reports`);
  return { status: "success", message: "File and saved OCR text removed. A deletion record remains so linked health records and audit history stay intact." };
}

export async function createEmergencyContact(patientId: string, _previous: CareLogFormState, formData: FormData): Promise<CareLogFormState> {
  const parsed = emergencyContactSchema.safeParse({ patientId, displayName: formData.get("displayName"), relationship: formData.get("relationship") ?? "", phone: formData.get("phone"), priority: formData.get("priority") ?? "1" });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the contact details and try again." };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before adding an emergency contact." };
  const { data: relationship, error: relationshipError } = await supabase.from("patient_relationships").select("status,can_read,can_write").eq("patient_id", patientId).eq("user_id", user.id).maybeSingle();
  if (relationshipError || relationship?.status !== "active" || !relationship.can_read || !relationship.can_write) return { status: "error", message: "You do not have active write access to this profile." };
  const { error } = await supabase.from("emergency_contacts").insert({ patient_id: patientId, display_name: parsed.data.displayName, relationship: parsed.data.relationship || null, phone: parsed.data.phone, priority: parsed.data.priority, created_by: user.id, visibility: "general" });
  if (error) return { status: "error", message: "The emergency contact could not be saved. Check your access and try again." };
  revalidatePath(`/account/patients/${patientId}`);
  return { status: "success", message: "Emergency contact saved. They have not been notified." };
}

export async function deleteEmergencyContact(patientId: string, contactId: string, _previous: CareLogFormState, _formData: FormData): Promise<CareLogFormState> {
  void _previous;
  void _formData;
  const parsed = emergencyContactIdSchema.safeParse({ patientId, contactId });
  if (!parsed.success) return { status: "error", message: "Choose a valid emergency contact." };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before removing an emergency contact." };
  const { data: relationship, error: relationshipError } = await supabase.from("patient_relationships").select("status,can_read,can_write").eq("patient_id", patientId).eq("user_id", user.id).maybeSingle();
  if (relationshipError || relationship?.status !== "active" || !relationship.can_read || !relationship.can_write) return { status: "error", message: "You do not have active write access to this profile." };
  const { data, error } = await supabase.from("emergency_contacts").delete().eq("id", contactId).eq("patient_id", patientId).select("id").maybeSingle();
  if (error || !data) return { status: "error", message: "The contact could not be removed. Check your access and try again." };
  revalidatePath(`/account/patients/${patientId}`);
  return { status: "success", message: "Emergency contact removed from this profile." };
}

export async function recordEmergencyAlert(patientId: string, _previous: CareLogFormState, formData: FormData): Promise<CareLogFormState> {
  const parsed = emergencyAlertSchema.safeParse({ patientId, alertType: formData.get("alertType") });
  if (!parsed.success) return { status: "error", message: "Choose a valid emergency action." };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before recording this emergency action." };
  const { data: relationship, error: relationshipError } = await supabase.from("patient_relationships").select("status,can_read,can_write").eq("patient_id", patientId).eq("user_id", user.id).maybeSingle();
  if (relationshipError || relationship?.status !== "active" || !relationship.can_read || !relationship.can_write) return { status: "error", message: "You do not have active write access to this profile." };
  const { error } = await supabase.from("emergency_alerts").insert({ patient_id: patientId, alert_type: parsed.data.alertType, status: "created", message: "A user recorded an emergency action in MedVita. No call, dispatch, location share, or contact notification was sent by the app.", created_by: user.id, visibility: "general" });
  if (error) return { status: "error", message: "The emergency action could not be recorded. Use your device to contact local emergency services directly." };
  revalidatePath(`/account/patients/${patientId}`);
  return { status: "success", message: "Action recorded. MedVita did not place a call, dispatch help, share location, or notify contacts. Use the manual call links below." };
}

export async function createCaregiverHandover(patientId: string, _previous: CareLogFormState, formData: FormData): Promise<CareLogFormState> {
  const parsed = caregiverHandoverSchema.safeParse({ patientId, toUserId: formData.get("toUserId") ?? "", note: formData.get("note") ?? "" });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the handover details and try again." };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { status: "error", message: "Sign in again before creating a handover." };
  const { data: relationship, error: relationshipError } = await supabase.from("patient_relationships").select("status,can_read,can_write").eq("patient_id", patientId).eq("user_id", user.id).maybeSingle();
  if (relationshipError || relationship?.status !== "active" || !relationship.can_read || !relationship.can_write) return { status: "error", message: "You do not have active write access to this profile." };

  if (parsed.data.toUserId) {
    if (parsed.data.toUserId === user.id) return { status: "error", message: "Choose another linked reader or save the handover for the profile care team." };
    const { data: recipient, error: recipientError } = await supabase.from("patient_relationships").select("status,can_read").eq("patient_id", patientId).eq("user_id", parsed.data.toUserId).maybeSingle();
    if (recipientError || recipient?.status !== "active" || !recipient.can_read) return { status: "error", message: "Choose an active linked reader for this profile." };
  }

  const now = new Date();
  const thirtyDaysAgo = new Date(now.valueOf() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const [{ data: profile, error: profileError }, { data: conditions, error: conditionsError }, { data: medicines, error: medicinesError }, { data: symptoms, error: symptomsError }, { data: appointments, error: appointmentsError }, { data: instructions, error: instructionsError }, { data: contacts, error: contactsError }, { data: tasks, error: tasksError }] = await Promise.all([
    supabase.from("patient_profiles").select("display_name,date_of_birth,life_stage").eq("id", patientId).maybeSingle(),
    supabase.from("medical_conditions").select("name,status,reported_by,verification_status").eq("patient_id", patientId).eq("visibility", "general").order("created_at", { ascending: false }).limit(10),
    supabase.from("medication_records").select("medicine_name,generic_name,strength,route,instructions,status").eq("patient_id", patientId).eq("visibility", "general").eq("status", "active").order("created_at", { ascending: false }).limit(10),
    supabase.from("symptom_observations").select("symptom,severity,notes,observed_at").eq("patient_id", patientId).eq("visibility", "general").gte("observed_at", thirtyDaysAgo).order("observed_at", { ascending: false }).limit(10),
    supabase.from("appointments").select("event_type,title,starts_at,location,status").eq("patient_id", patientId).eq("visibility", "general").eq("status", "scheduled").gte("starts_at", now.toISOString()).order("starts_at", { ascending: true }).limit(20),
    supabase.from("health_events").select("title,description,occurred_at,verification_status").eq("patient_id", patientId).eq("visibility", "general").eq("source", "clinician").order("occurred_at", { ascending: false }).limit(5),
    supabase.from("emergency_contacts").select("display_name,relationship,phone,priority").eq("patient_id", patientId).eq("visibility", "general").order("priority", { ascending: true }).limit(10),
    supabase.from("caregiver_tasks").select("title,due_at,notes,status").eq("patient_id", patientId).eq("status", "open").order("due_at", { ascending: true, nullsFirst: false }).limit(10),
  ]);
  if (profileError || conditionsError || medicinesError || symptomsError || appointmentsError || instructionsError || contactsError || tasksError || !profile) return { status: "error", message: "Some profile records could not be loaded. No handover was saved; reload and try again." };
  if (profile.life_stage === "adolescent" && parsed.data.note) return { status: "error", message: "Free-text handover notes are disabled for adolescent profiles to protect sensitive information." };

  const clean = (value: string | null | undefined) => (value ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 240);
  const section = (title: string, values: string[]) => `${title}\n${values.length ? values.map((value) => `• ${value}`).join("\n") : "• None recorded in the available profile data."}`;
  const birthDate = profile.date_of_birth ? new Date(`${profile.date_of_birth}T00:00:00.000Z`) : null;
  let age: string = "Not recorded";
  if (birthDate && !Number.isNaN(birthDate.valueOf()) && birthDate <= now) {
    let years = now.getUTCFullYear() - birthDate.getUTCFullYear();
    if (now.getUTCMonth() < birthDate.getUTCMonth() || (now.getUTCMonth() === birthDate.getUTCMonth() && now.getUTCDate() < birthDate.getUTCDate())) years--;
    age = `${years} years`;
  }
  const pendingInvestigations = (appointments ?? []).filter((item) => item.event_type === "laboratory_test" || item.event_type === "imaging");
  const handoverText = [
    `MEDVITA CARE HANDOVER — ${clean(profile.display_name)}`,
    `Generated: ${now.toISOString()}`,
    `Age: ${age}`,
    "Snapshot of records visible to the requesting account. User-entered records may be incomplete or unverified.",
    section("CONDITION NOTES", (conditions ?? []).map((item) => `${clean(item.name)} — ${clean(item.status)}; ${clean(item.reported_by)} report; ${clean(item.verification_status)}`)),
    section("CURRENT MEDICINE NOTES — NOT VERIFIED PRESCRIPTIONS", (medicines ?? []).map((item) => `${clean(item.medicine_name)}${item.generic_name ? ` (${clean(item.generic_name)})` : ""}${item.strength ? `, ${clean(item.strength)}` : ""}${item.route ? `, ${clean(item.route)}` : ""}${item.instructions ? ` — recorded directions: ${clean(item.instructions)}` : ""}`)),
    section("RECENT GENERAL SYMPTOM REPORTS — LAST 30 DAYS", (symptoms ?? []).map((item) => `${clean(item.observed_at)} — ${clean(item.symptom)}; severity ${item.severity ?? "not recorded"}/5${item.notes ? `; ${clean(item.notes)}` : ""}`)),
    section("UPCOMING APPOINTMENTS", (appointments ?? []).map((item) => `${clean(item.starts_at)} — ${clean(item.title)} (${clean(item.event_type)})${item.location ? `, ${clean(item.location)}` : ""}`)),
    section("SCHEDULED LABORATORY OR IMAGING APPOINTMENTS (PENDING INVESTIGATION FOLLOW-UP)", pendingInvestigations.map((item) => `${clean(item.starts_at)} — ${clean(item.title)} (${clean(item.event_type)})`)),
    section("CLINICIAN-SOURCED PROFILE NOTES — VERIFY STATUS", (instructions ?? []).map((item) => `${clean(item.occurred_at)} — ${clean(item.title)}${item.description ? `: ${clean(item.description)}` : ""}; ${clean(item.verification_status)}`)),
    section("EMERGENCY CONTACTS", (contacts ?? []).map((item) => `${clean(item.priority === 1 ? "Primary" : item.priority === 2 ? "Secondary" : "Additional")} — ${clean(item.display_name)}${item.relationship ? ` (${clean(item.relationship)})` : ""}: ${clean(item.phone)}`)),
    section("OPEN CARE TASKS", (tasks ?? []).map((item) => `${clean(item.title)}${item.due_at ? ` — due ${clean(item.due_at)}` : ""}${item.notes ? `; ${clean(item.notes)}` : ""}`)),
    parsed.data.note ? `HANDOVER NOTE\n${clean(parsed.data.note)}` : "",
    "This saved handover is a point-in-time summary, not a live record or a clinical recommendation. It does not change access permissions or notify the recipient.",
  ].filter(Boolean).join("\n\n").slice(0, 12_000);

  const { error } = await supabase.from("caregiver_handover_records").insert({ patient_id: patientId, from_user_id: user.id, to_user_id: parsed.data.toUserId || null, handover_text: handoverText, visibility: "general" });
  if (error) return { status: "error", message: "The handover could not be saved. Check your access and try again." };
  revalidatePath(`/account/patients/${patientId}`);
  return { status: "success", message: "Handover saved to this profile. No care access changed and no recipient was notified." };
}
