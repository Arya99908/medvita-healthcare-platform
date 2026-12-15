# MEDVITA

**Your Health. Your Life. One Connected Ecosystem.**

MEDVITA is a family healthcare coordination platform built with Next.js and Supabase. It brings infant, child, adolescent, adult, and elderly health tracking into a single household workspace while keeping caregiver shift coordination, clinical visit preparation, and role-based privacy controls under one roof.

- **Live deployment:** [medvita-healthcare-platform.vercel.app](https://medvita-healthcare-platform.vercel.app)
- **Plans & pricing:** [medvita-healthcare-platform.vercel.app/pricing](https://medvita-healthcare-platform.vercel.app/pricing)
- **Pitch presentation deck (PPTX):** [`docs/MEDVITA_SCI-MTK-002.pptx`](docs/MEDVITA_SCI-MTK-002.pptx)
- **Market prospectus (PDF):** [`docs/MEDVITA-Shark-Tank-Market-and-Revenue-Prospectus.pdf`](docs/MEDVITA-Shark-Tank-Market-and-Revenue-Prospectus.pdf)
- **Compliance pages:** [`/privacy`](https://medvita-healthcare-platform.vercel.app/privacy) | [`/terms`](https://medvita-healthcare-platform.vercel.app/terms) | [`/refund-policy`](https://medvita-healthcare-platform.vercel.app/refund-policy)

## Demo Video

Watch the [MEDVITA SCI-MTK-002 PowerPoint demo](https://medvita-healthcare-platform.vercel.app/MEDVITA_SCI-MTK-002_PowerPoint_Demo.mp4). The MP4 is also stored in the repository at [`public/MEDVITA_SCI-MTK-002_PowerPoint_Demo.mp4`](public/MEDVITA_SCI-MTK-002_PowerPoint_Demo.mp4).

---

## Problem Statement

Urban households face three daily coordination gaps across generations:

1. **Fragmented household records:** Working adults managing children, teenagers, themselves, and aging parents juggle disconnected apps, paper prescriptions, and unorganized WhatsApp image folders.
2. **Unprepared outpatient consultations:** Physicians routinely spend a large share of a short consultation reconstructing prescriptions, missed doses, and ungraphed blood pressure or glucose readings from paper files.
3. **Lack of caregiver handovers:** Siblings, spouses, and home nurses sharing care duties for seniors have no reliable daily log of evening medications, hydration, falls, or shift notes.

MEDVITA consolidates longitudinal tracking across all four life stages so patients walk into clinics with structured summaries, families coordinate daily tasks without missing doses, and sensitive adolescent entries stay private.

---

## Clinical Safety, Privacy & Non-SaMD Scope

- **Non-diagnostic boundaries:** MEDVITA is a personal health organization and consultation preparation tool, not a Software as a Medical Device (SaMD). AI visit summaries distinguish recorded facts from missing records and never issue diagnoses or modify prescriptions automatically.
- **Synthetic dataset:** All built-in workspace personas (`Aarav Sharma`, `Vihaan Mehta`, `Ananya Sharma`, `Kabir Nair`, `Priya Sharma`, `Rajesh Sharma`) and sample records use fictional values. No real patient photographs, videos, or personal medical records are included in the repository.
- **Always-free emergency and accessibility features:** The Emergency ICE Medical Card (blood group, allergies, emergency contacts), local `tel:` ambulance calling, medication adherence checklists, and Light / Dark / High-Contrast display modes are never placed behind a paywall.
- **Adolescent privacy & DPDP alignment:** Minor account creation captures guardian attestation. Private menstrual and personal journal records under Adolescent Health are isolated from general caregiver handovers and shared family exports, aligned with India's Digital Personal Data Protection (DPDP) Act, 2023.
- **Downgrade protection:** Canceling or downgrading a paid subscription never hides, locks, or deletes previously entered health records, documents, or JSON exports (`/api/account/export`).

---

## Market Prospectus & Commercial Model

Detailed financial projections, market breakdowns, and competitor tables are available in [`docs/MEDVITA-Shark-Tank-Market-and-Revenue-Prospectus.pdf`](docs/MEDVITA-Shark-Tank-Market-and-Revenue-Prospectus.pdf). External industry benchmarks below are separated from internal operating targets.

### Market Backdrop
- **India digital health market:** Valued at $7.63B (narrow health IT scope, MarketsandMarkets) to $10.6B–$19.14B (broader e-health, IMARC / Custom Market Insights) in 2025, estimated at $12.81B–$23.78B in 2026, and projected to reach $23.33B by 2030 (~25.0% CAGR).
- **ABDM public digital infrastructure:** Over 99 crore ABHA IDs, 100+ to 134.4 crore linked health records, 6.19+ lakh registered facilities (HFR), and 14.5+ lakh registered clinicians (HPR) allow MEDVITA to focus on being the household Personal Health Record (PHR) and coordination layer.
- **Demographic shift:** India's 60+ population is projected near ~230 million by 2036 alongside high prevalence of hypertension and Type 2 diabetes requiring continuous daily home tracking.

### Customer Segments & Distribution Strategy
1. **B2C household anchor (ages 30–50):** Urban and NRI adults managing aging parents alongside children and teenagers (~70% target revenue mix via annual household plans).
2. **B2B2C clinics (pediatrics, internal medicine, geriatrics):** Clinics subscribe to the Doctor Dashboard at ₹999/doctor/month and hand discharged or OPD patients waiting-room 14-day Family Plus QR passes (`MEDVITACLINIC14`), lowering B2C acquisition cost (~20% target mix).
3. **Opt-in diagnostic & pharmacy referrals:** User-initiated refill or lab links triggered directly from prescription or preventive reminders (~10% target mix), with zero raw health data brokerage.

### Competitive Comparison

| Platform / Category | Core Strength | Gap Covered by MEDVITA |
| :--- | :--- | :--- |
| **Hospital portals (Apollo, Max, Practo)** | Appointment booking and chain-specific lab PDFs | Siloed per hospital; lacks daily home vitals, feeding logs, or caregiver shift tasks |
| **E-pharmacies (Tata 1mg, PharmEasy)** | Medicine fulfillment and lab packages | Built around orders; no multi-generational records or teen privacy isolation |
| **Apple Health / Google Health** | Device step and heart rate telemetry | Hardware/OS gated; no family caregiver roles, infant feeding, or prescription timing slots |
| **Single-stage point apps (Flo, BabyChakra)** | Focused single-purpose tracking | Splits one family across 4–5 unrelated apps; leaves seniors offline |
| **MEDVITA** | **Unified Household Health Workspace** | **4 life stages (Infant to Elderly), Caregiver Handovers, Adolescent Privacy Shield, OCR & AI Visit Prep, Dual-Line BP Trends** |

### Target Unit Economics (Operating Model)
- **Serverless variable cost (target COGS):** Bounded Next.js, Supabase Postgres, and gated OCR/AI calls target ~₹20–₹35 per family per month (>75–85% gross margin target at scale).
- **Acquisition & retention targets:** Clinic QR pass onboarding targets a blended CAC of ₹400–₹700, paired with recurring chronic care and pediatric vaccination schedules targeting 75–85% annual retention (3+ year expected lifetime, LTV:CAC >= 6x–8x, <4 month payback target).
- **Illustrative 36-month milestone:** 100,000 paying Family Plus households at ₹1,999/year represents ~₹20 Cr (~$2.4M) ARR before Clinic B2B and opt-in partner revenue.

---

## Pitch Presentation Deck (MEDTANK 2026 · SCI-MTK-002)

The complete competition slide deck is stored at [`docs/MEDVITA_SCI-MTK-002.pptx`](docs/MEDVITA_SCI-MTK-002.pptx) (`44` slides total: `15` main stage slides + `29` hidden Q&A appendix exhibits `A01–A29`, plus an embedded `4`-minute Dark-Mode product walkthrough video on Slide 5).

| Slide Group | Coverage |
| :--- | :--- |
| **Slides 01 – 04** | Household medication accountability hook (*"Did Dad take his tablet?"*), outpatient gap backed by ICMR-INDIAB (2023), 5-step connected routine (`Record → Organise → Analyse → Coordinate → Prepare`) across 22 modules and 6 fictional profiles, and competitor comparison |
| **Slide 05** | Embedded `04:00` (`1920×1080`) Dark-Mode prototype demonstration film walking through onboarding, child/adolescent privacy, adult BP tracking, eldercare hydration, Lab PDF Auto-Parser, 4-slot medications, caregiver WhatsApp digests, AI visit prep, Doctor QR passes, and emergency assistance |
| **Slides 06 – 11** | Indian household funnel (`3.37 Cr → 14.4L → 34,669` Year-3 paying households), conditional Indonesia post-pilot research, `₹1,999/yr` (`₹5.48/day`) family pricing, 10-clinic acquisition funnel, unit contribution (`₹1,540/yr`, ~5-month unit payback vs. Month-30 operating breakeven), and 3-year operating forecast (`₹412.94L` revenue / `₹20.34L` Year-3 operating profit vs. `-₹56.34L` downside sensitivity) |
| **Slides 12 – 15** | Proposed `90`-day 5-clinic feasibility study across `100` consenting adult households, consent & DPDP / CDSCO / ABDM pre-launch guardrails, `₹1 Cr` milestone-gated 18-month seed allocation, and closing caregiver handover summary |
| **Slides 16 – 44 (`A01–A29`)** | Quick-jump jury Q&A exhibits: 22-module working vs. simulated status matrix, video profile checkpoints, detailed competitor matrix, financial sensitivity tables, pilot safety stops, regulatory checklist, 4-screen offline demonstration backup, and research bibliography |

---

## Subscription Tiers & Entitlements (`/pricing` & `/account/billing`)

Plan metadata is maintained in [`src/lib/billing/plans.ts`](src/lib/billing/plans.ts) and enforced on the server via Supabase `subscriptions`, `webhook_events`, and `trial_promo_codes`:

| Plan | Monthly | Annual | Designed For | Core Features & Quotas |
| :--- | :---: | :---: | :--- | :--- |
| **Care Free** | **₹0** | **₹0 / forever** | Single users & emergency readiness | 1 profile, always-free Emergency ICE Card & `tel:` ambulance dialler, allergy alerts, up to 5 active medications (Morning/Afternoon/Evening/Night tracking), 30-day vital logging (7D chart), 5 uploads (25 MB), 5 calendar events, 2 habits, 1 AI summary preview/month, Light / Dark / High-Contrast themes |
| **Family Plus** | **₹249/mo** | **₹1,999/yr** | Multi-generational households *(~₹28/member/mo)* | Up to 6 family profiles across all 4 life stages, Adolescent Privacy Shield, unlimited medications & full vital history, 7D/14D/30D/All dual-line BP charts + PDF/Print exports, 4 caregiver invites & shift handovers, 5 GB vault + OCR extraction, unlimited AI visit preparation, recurring `.ics` sync, 14-day trial |
| **Care Pro** | **₹499/mo** | **₹3,999/yr** | Intensive eldercare & home nursing | Up to 12 profiles, unlimited family & nurse caregivers, 25 GB high-res imaging archive, priority missed-task escalation logs, ABDM PHR sync roadmap |
| **Clinic B2B** | **₹999/mo** | **₹9,990/yr** | Clinics & solo practitioners | Verified Doctor Dashboard access, clinician notes separated from patient & AI records, 10 co-branded 14-day Family Plus QR passes per month |

Invited caregivers (`/account/care`) and verified doctors (`/account/doctor`) accessing a household owner's shared patient profile are exempt from purchasing an individual paid tier.

---

## Complete Product Functionality

### 1. Customer Onboarding & Payment Demo (`Customer Onboarding Demo`)
Available directly from the main workspace header and sidebar:
1. **Account Registration:** Name, email, +91 mobile number with interactive Demo OTP check, password visibility + strength meter, care goal selection, DPDP consent checkbox, and a 1-click sample autofill.
2. **Patient / Elderly Health Intake:** Demographics, relationship, life stage auto-detection, Blood Group, Height/Weight with live read-only BMI calculation, Baseline BP & Blood Glucose, Patient Phone, Primary Caretaker Name & Phone, Secondary Emergency Contact, Attending Doctor & Hospital, Chronic Conditions, Drug/Food Allergies, Mobility & Fall-Risk selector, Cognitive Medication Check-off toggle, Dietary preference, Privacy/High-Contrast toggles, and a Starter Medication builder with 4 daily time slots.
3. **Live Profile Workspace:** Creates the new patient inside workspace state, seeds matching baseline observations, medications, emergency contacts, and a caretaker task, and renders all 22 modules for that person alongside active tier quota status (`1/1 slots`).
4. **Subscription Portal & Sandbox Checkout:** Compares Free vs. Paid tiers with Monthly/Annual toggle (~33% annual savings), triggers contextually when adding a second member, and walks through a Razorpay-style checkout modal (UPI Autopay QR, Card, Netbanking) that unlocks `Family Plus` (`1/6 slots`) with a transaction receipt.

### 2. Life-Stage Modules
- **Infant & Child Health (`Aarav Sharma, 9m` / `Vihaan Mehta, 8y`):** Milk quantity, breastfeeding and formula logs, bowel/loose motion frequency, vomiting frequency, temperature, urination and wet diapers, sleep duration, weight and height growth history, vaccination schedules, developmental milestones, and pediatric visit summaries.
- **Adolescent Health (`Ananya Sharma, 16y` / `Kabir Nair, 16y`):** Gender-aware views including female menstrual tracking, cycle calendar, duration trend chart, flow and symptom logs; male puberty and wellness education; acne, hygiene, emotional wellbeing, nutrition, exercise, and sleep logs; plus an **Adolescent Privacy Shield** isolating private entries from shared family or caregiver reports.
- **Adult Health (`Priya Sharma, 42y`):** Hypertension and Type 2 diabetes tracking, systolic/diastolic blood pressure, blood glucose logs, body weight, exercise, nutrition, sleep, medication adherence, laboratory reports, preventive reminders, and appointments.
- **Elderly Care (`Rajesh Sharma, 72y`):** Chronic disease tracking, polypharmacy, symptoms (vomiting, loose motions, fever, pain, dizziness, falls, breathlessness), appetite, hydration, sleep, walking frequency and mobility, blood pressure and glucose trends, hospitalization/discharge history, caregiver shift assignments, ICE emergency contacts, and shift handover briefs.

### 3. Connected Care Modules (22 Destinations)
1. **Overview Dashboard:** Active profile record summary, daily care pulse strip, metric sparklines, primary trend chart, medication quick-toggles, urgent symptom warnings, pending caregiver task check-offs, and visit-prep entry.
2. **My Health Profile:** Demographics, verified/unverified badges, blood group, allergies, medical history, attending clinician, facility, dietary context, emergency contact, and editor modal.
3. **Child Health** | **Adolescent Health** | **Adult Health** | **Elderly Care:** Stage-tailored recording forms, longitudinal timelines, and milestone or frailty views.
4. **Medical History:** Chronological record timeline filterable by date range and entry category, showing author/source labels, linked documents, and create/edit/delete dialogs.
5. **Medical Documents & Local OCR:** Upload PDF, JPG, PNG, or TXT documents (`1.5 MB` demo limit, `4 MB` account limit), preview, download, search, and delete files. Includes client-side `PDF.js` + `Tesseract.js` WebAssembly English OCR (`public/ocr/`) extracting separated candidate fields plus a Lab PDF Auto-Parser preview.
6. **Medication Management:** Prescription builder (dosage, frequency, doctor, start/end dates, refill count), 4 daily groups (Morning, Afternoon, Evening, Night), Taken/Missed/Paused status updates, duplicate/incomplete-record review notices, administration log, and opt-in Partner Refill link preview.
7. **AI Health Intelligence:** Generates structured visit-preparation briefs from the selected patient's recorded observations, separating recorded facts from missing fields, comparing historical symptoms, listing medication adherence, and saving/exporting `.txt` summaries. Uses deterministic sample output on `/` and gated Vercel AI Gateway summaries inside authenticated `/account/patients/[patientId]` when configured.
8. **Remedies & Wellness** | **Exercise** | **Food & Nutrition** | **Habits & Lifestyle:** Searchable, life-stage-aware wellness education with medical precaution banners, allergy-aware meal guidance, personal weekly goals, dated completion logging, undo support, and progress bars.
9. **Medical Calendar:** Month, Week, Day, and Agenda views for doctor visits, hospital admissions/discharges, lab investigations, vaccinations, follow-ups, caregiver visits, and medication reminders; recurrence (`daily`, `weekly`, `monthly`), duplicate detection, status completion/cancellation, and `.ics` export.
10. **Caregiver Management:** Add/edit caregivers, role and permission scopes, task assignments, missed-task tracking, 21:00 WhatsApp Guardian Digest preview with simulated `TAKEN` confirmation, activity history, and downloadable Health Handovers.
11. **Doctor Dashboard:** Shared patient switcher, longitudinal vitals and history review (private adolescent logs excluded), separate clinician-authored notes and AI summary reviews, appointment follow-ups, report print/export, and Clinic B2B 14-day QR pass issuance (`MEDVITACLINIC14`).
12. **Hospital Records:** Filtered admissions, discharge summaries, specialist consultations, and attached report references.
13. **Emergency Assistance:** High-contrast emergency view with national/regional numbers (`108` / `112`), caregiver quick-dial `tel:` links, ICE medical card, browser geolocation share disclosure, and honest escalation history.
14. **Analytics & Reports:** Interactive SVG trend charts (`Blood pressure` dual systolic/diastolic, `Blood glucose`, `Weight`, `Temperature`, `Sleep`, `Menstrual cycle duration`) with `7D / 14D / 30D / All` ranges, hover crosshair/tooltips, keyboard arrow inspection, stat strip (Latest / Average / Range), symptom counts, medication adherence score, wellness progress, and print-ready PDF export.
15. **Notifications:** Category filters, read/unread toggle, unread badge counters, and notification preferences.
16. **Settings:** Patient switcher, UI label translation (English, Hindi, Kannada), Light / Dark / High-Contrast themes, large text toggle, confidentiality reminders, emergency number config, JSON data export, and confirmed reset.

---

## Authenticated Routes & Security Architecture

Separate from `/` (public frictionless presentation workspace), `/login` and `/account/*` enforce Supabase Auth and Postgres Row-Level Security (RLS):

| Route | Purpose |
| :--- | :--- |
| `/pricing` | Public 4-tier subscription matrix (Monthly vs. Annual) and ethical feature guarantees |
| `/login`, `/reset-password`, `/update-password` | Email/password authentication and recovery |
| `/account` | Household dashboard, entitlement-checked profile creation, DPDP deletion request, and `/api/account/export` |
| `/account/billing` | Active subscription badge, quota progress bars, promo redemption (`/api/billing/redeem-trial`), checkout (`/api/billing/checkout`), and cancel (`/api/billing/cancel`) |
| `/account/patients/[patientId]` & `/reports` | RLS-protected records, medicines, OCR uploads, AI summaries, and 7/30/90/365-day print reports |
| `/account/care`, `/account/calendar`, `/account/notifications`, `/account/security` | Shared caregiver tasks, `.ics` export, notification preferences, and MFA/TOTP enrollment |
| `/account/doctor` & `/account/doctor/patients/[patientId]` | Verified doctor portal with consented read-only history and clinician notes |
| `/account/admin` | Admin review queue for clinician verification and deletion requests |
| `/privacy`, `/terms`, `/refund-policy` | DPDP Act 2023 privacy, non-SaMD clinical terms, and cancellation policy pages |

### Security Highlights
- **Row-Level Security:** Strict user ownership, relationship-based caregiver/doctor read/write scopes, adolescent private entry isolation, and read-only client access to `subscriptions` (writes confined to verified server/webhook handlers).
- **Payment & Webhook Integrity:** Minor-unit pricing (`paise`) resolved exclusively server-side, constant-time `crypto.timingSafeEqual` HMAC-SHA256 verification on `/api/billing/webhook` and `/api/billing/verify`, and replay idempotency via `webhook_events`.
- **Browser & HTTP Hardening:** Strict Content Security Policy, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, Zod input validation, rate limiting, and download filename sanitization.

---

## Verification Summary

- **Tests:** `252` Vitest unit and integration tests passing across `44` test files (`npm test`).
- **Static analysis & build:** Clean `eslint .` (`npm run lint`), `tsc --noEmit` (`npm run typecheck`), and production Next.js 16 Turbopack build (`npm run build`) across all `29` routes.
- **Database migrations:** Supabase SQL migrations under `supabase/migrations/` and pgTAP RLS tests under `supabase/tests/`.

---

## Local Setup & Commands

Requirements: **Node.js >= 22** and **npm**.

```bash
git clone https://github.com/Arya99908/medvita-healthcare-platform.git
cd medvita-healthcare-platform
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The root workspace, onboarding portal, `/pricing`, and legal routes work locally without external keys.

To connect Supabase Auth, Postgres RLS, AI Gateway summaries, or live Razorpay billing:

```bash
cp .env.example .env.local
```

Configure `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, server-only `SUPABASE_SERVICE_ROLE_KEY`, optional `AI_GATEWAY_API_KEY` + `MEDVITA_AI_MODEL`, and optional `RAZORPAY_KEY_ID` + `RAZORPAY_KEY_SECRET` + `RAZORPAY_WEBHOOK_SECRET`. Never commit `.env.local` or expose server keys to client components.

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

---

## Project Structure

```text
src/app/                  Next.js App Router pages, legal routes, API endpoints, and account workspace
src/components/demo/      22-module demo workspace, interactive SVG charts, onboarding portal, ecosystem panels
src/lib/billing/          Subscription plans, pricing helpers, server entitlement checks, and rate limiting
src/lib/demo/             Synthetic life-stage profiles, selectors, date utilities, and report generator
src/lib/security/         Input/filename sanitization and security utilities
supabase/migrations/      PostgreSQL schema, RLS policies, billing tables, and promo codes
supabase/tests/           pgTAP Row-Level Security test suites
docs/                     Pitch presentation deck (PPTX), Market & Revenue Prospectus PDF, architecture overview, and admin setup guide
tests/                    Cross-module integration and regression tests
```

---

## License & Authorship Notice

Every application route displays the copyright footer:
`© 2026 MedVita. All Rights Reserved. Original software, source code, design and documentation. Unauthorised reproduction or distribution is prohibited. Created by Rahul Arya AV`
