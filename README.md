# MEDVITA — Multi-Generational Family Healthcare Operating System

**Your Health. Your Life. One Connected Ecosystem.**

MEDVITA is a full-stack healthcare coordination platform combining a **22-module interactive multi-generational prototype** (`/`) with a **Supabase Row-Level Security (RLS) backed account portal** (`/account/*`), **4-tier B2C2B subscription & Razorpay payment infrastructure** (`/pricing`, `/account/billing`, `/api/billing/*`), and **4-step live customer onboarding** (`Customer Onboarding Demo`).

> **Live Application:** [medvita-healthcare-platform.vercel.app](https://medvita-healthcare-platform.vercel.app)
> **Public Plans & Billing Showcase:** [medvita-healthcare-platform.vercel.app/pricing](https://medvita-healthcare-platform.vercel.app/pricing)
> **Market & Revenue Prospectus (PDF):** [`docs/MEDVITA-Shark-Tank-Market-and-Revenue-Prospectus.pdf`](docs/MEDVITA-Shark-Tank-Market-and-Revenue-Prospectus.pdf)
> **Legal & Compliance:** [`/privacy`](https://medvita-healthcare-platform.vercel.app/privacy) · [`/terms`](https://medvita-healthcare-platform.vercel.app/terms) · [`/refund-policy`](https://medvita-healthcare-platform.vercel.app/refund-policy)

---

## Executive Summary & Clinical Problem Solved

Modern urban households suffer from **multi-generational care fragmentation**:
1. **For Families ("The Sandwich Generation", Ages 30–50):** Working adults simultaneously manage infant feedings/vaccines, adolescent health and privacy, their own preventive labs, and aging parents' blood pressure, diabetes, mobility/fall risks, and daily polypharmacy—scattered across WhatsApp screenshots, plastic bags of torn prescriptions, and disconnected single-stage apps.
2. **For Doctors & Outpatient Clinics:** Clinicians lose up to **35–45% of a 7–10 minute OPD consultation** reconstructing unordered prescriptions, missed doses, and ungraphed home vitals.
3. **For Home Caregivers & Remote Adult Children:** Siblings and paid home nurses have no unified daily shift handover sheet, medication verification audit, or 21:00 compliance digest.

**MEDVITA's Solution:** One longitudinal, life-stage-adaptive household health workspace spanning **Infant → Child → Adolescent → Adult → Elderly Care**, connecting patients, family caregivers, and doctors while enforcing strict privacy isolation, ethical safety boundaries, and server-verified B2C2B monetization.

---

## Ethical, Clinical & Demonstration Guardrails

- **100% Synthetic Dataset & Zero Unconsented Patient Media:** All default profiles (`Aarav Sharma`, `Vihaan Mehta`, `Ananya Sharma`, `Kabir Nair`, `Priya Sharma`, `Rajesh Sharma`), prescriptions, labs, and generated customer onboarding samples use fictional data. Zero real patient photographs, videos, or personal EHRs exist anywhere in this repository.
- **Non-SaMD Clinical Integrity:** MEDVITA is a personal health organization, adherence, and pre-consultation briefing tool—**not** a Software as a Medical Device (SaMD). AI Visit Prep strictly separates recorded facts from missing information and never diagnoses, recommends therapy changes, or alters prescriptions.
- **Safety Never Behind a Paywall:** Emergency Assistance, the ICE Medical Card (blood group, drug/food allergies, emergency contacts), `tel:` ambulance calling, medication adherence tracking, and Light / Dark / High-Contrast WCAG accessibility controls remain **100% Free Forever**.
- **Downgrade Read-Preservation:** Canceling or downgrading a paid subscription never deletes, hides, or locks existing medical records, uploaded files, or portable exports (`/api/account/export`).

---

## Market Prospectus & Commercial Viability (Shark Tank Investor Brief)

*(Full financial tables, sector breakdowns, and competitor benchmarking are published in [`docs/MEDVITA-Shark-Tank-Market-and-Revenue-Prospectus.pdf`](docs/MEDVITA-Shark-Tank-Market-and-Revenue-Prospectus.pdf). Figures below separate external market benchmarks from illustrative operating targets.)*

### 1. Macro Market Opportunity & Indian Digital Health Tailwinds
- **India Digital Health Market:** Estimated at **$7.63B** (narrow Health-IT scope, *MarketsandMarkets*) to **$10.6B–$19.14B** (broader e-health, *IMARC Group / Custom Market Insights*) in 2025, reaching **$12.81B–$23.78B** in 2026 and projected toward **$23.33B by 2030 (~25.0% CAGR)**.
- **Public Digital Public Infrastructure (ABDM / ABHA):** With **~99 crore ABHA IDs**, **100+ to 134.4 crore linked health records**, **6.19+ lakh registered health facilities (HFR)**, and **14.5+ lakh registered doctors (HPR)**, MEDVITA positions directly as the consumer/family Personal Health Record (PHR) and Care-Coordination UI layer—rather than building clinical rails from scratch.
- **Demographic Drivers:** India's 60+ population is projected to reach **~230 million by 2036** alongside rising dual hypertension/diabetes prevalence and urgent demand for privacy-first adolescent health tracking.

### 2. Three Paying Customer Segments & B2C2B Flywheel
1. **Primary Payer (B2C Household SaaS):** Urban & NRI "Sandwich-Generation" anchors paying **₹1,999/year (~₹28/member/month across 6 profiles)** to coordinate parents, children, caregivers, and doctor visits.
2. **Channel Partner & Secondary Payer (B2B2C Clinics):** Independent pediatricians, internal-medicine physicians, and geriatric clinics paying **₹999/doctor/month** for pre-organized patient visit summaries and issuing **14-day Patient QR Trial Passes (`MEDVITACLINIC14`)** at OPD/discharge—driving low-CAC patient onboarding.
3. **Consent-Led Partner Ecosystem:** Strictly opt-in pharmacy refills and lab test scheduling triggered by user action (zero resale or brokerage of raw health data).

### 3. Competitive Moat Comparison

| Platform / Category | Strengths | Structural Gap Filled by MEDVITA |
| :--- | :--- | :--- |
| **Hospital Portals (Apollo / Max / Practo)** | Appointment booking & single-chain lab PDFs | Siloed to one provider; zero home daily vitals, infant feeding logs, or caregiver shift handovers |
| **E-Pharmacies (Tata 1mg / PharmEasy)** | Medicine delivery & diagnostic discounts | Transactional commerce; no longitudinal 4-life-stage memory or adolescent privacy separation |
| **Apple Health / Google Health** | Wearable telemetry (steps, heart rate) | Hardware/OS-locked; lacks Indian family caregiving hierarchies, infant feeds, or prescription slots |
| **Single-Stage Apps (Flo / BabyChakra)** | Deep single-niche UI | Fragments a household across 4–5 separate apps; excludes elders and multi-member coordination |
| **MEDVITA** | **Unified Household Health OS** | **4 Life Stages + Caregiver Handovers + Adolescent Privacy Shield + OCR/AI Visit Prep + Dual-Line BP Analytics** |

### 4. Target Unit Economics & 36-Month Illustrative Trajectory
- **Serverless Variable Cost (Target COGS):** Next.js + Supabase Postgres + bounded OCR/AI quotas target **~₹20–₹35 / paying family / month** (`>75–85%` target gross margin).
- **Customer Acquisition & Retention Targets:** Clinic QR pass distribution targets a blended CAC of **₹400–₹700**, paired with multi-year family lock-in (**75–85% target annual retention** across recurring elder chronic care and 5-year pediatric schedules), yielding **LTV:CAC ≥ 6x–8x** and **< 4-month payback target**.
- **36-Month Illustrative Capture (SOM Benchmark):** `100,000` paying Family Plus households at `₹1,999/yr` ≈ **₹20 Cr (~$2.4M) ARR** (excluding Clinic B2B & opt-in partner uplift).

---

## Commercial Subscription Architecture (`/pricing` & `/account/billing`)

Authoritatively defined in [`src/lib/billing/plans.ts`](src/lib/billing/plans.ts) and enforced server-side in Supabase (`subscriptions`, `webhook_events`, `trial_promo_codes` tables):

| Tier | Monthly | Annual | Target Segment | Key Entitlements |
| :--- | :---: | :---: | :--- | :--- |
| **Care Free** | **₹0** | **₹0 / forever** | Individual users & safety baseline | **1 profile**, Emergency ICE Card & `tel:` ambulance dialler (**always free**), allergy warnings, **5 active meds** (4-slot adherence), **30-day vitals** (7D trend), **5 docs (25 MB)**, **5 upcoming events**, **2 habits**, **1 AI sample/mo**, Dark & High-Contrast accessibility |
| **Family Plus** *(Most Popular)* | **₹249/mo** | **₹1,999/yr** | Families & NRI caregivers *(~₹28/member/mo)* | **Up to 6 profiles** across all 4 life stages, **Adolescent Privacy Shield** (excluded from shared views), unlimited meds & history, dual-line **7D/14D/30D/All** charts + PDF/Print exports, **4 caregiver invites** + shift handovers, **5 GB encrypted vault + OCR extraction**, **unlimited AI Visit Prep**, recurring `.ics` calendar sync, 14-day risk-free trial |
| **Care Pro** | **₹499/mo** | **₹3,999/yr** | Intensive eldercare & home nursing | Up to **12 profiles**, **unlimited caregivers/home nurses**, **25 GB high-res imaging/discharge vault**, priority missed-task escalations, ABDM PHR sync roadmap |
| **Clinic B2B** | **₹999/mo** | **₹9,990/yr** | Pediatricians, physicians & geriatric clinics | **Verified Doctor Dashboard**, shared patient summaries, clinician-entered notes cleanly separated from AI content, **10 co-branded 14-day Family Plus QR trial passes / month** |

> **Collaborator Exemption:** Invited caregivers (`/account/care`) and verified doctors (`/account/doctor`) operating on a household owner's shared patient profile are never forced to purchase their own subscription to record shift tasks or clinical notes.

---

## Complete Product Functionality Inventory

### A. Interactive 4-Step Live Customer Onboarding & Payment Demo (`Customer Onboarding Demo`)
Accessible cleanly from the topbar/sidebar on `/`:
1. **Step 1 — Account Setup & DPDP Consent:** Account holder name, email, phone (+91 interactive Demo OTP verification), primary care goal, password strength meter, DPDP Act 2023 minor/privacy consent, plus 1-click **Auto-fill sample customer**.
2. **Step 2 — Comprehensive Patient / Elderly Health Intake:** Demographic fields, relationship, life stage auto-suggestion (`Infant` → `Elderly`), Blood Group, Height/Weight with **live read-only BMI calculation**, Baseline BP (Systolic/Diastolic), Blood Glucose, Patient Phone, **Primary Caretaker Name & Phone**, Secondary Emergency Contact, Attending Doctor/Hospital, Chronic Condition chips, Drug/Food Allergy tags, **Mobility & Fall-Risk Status**, Cognitive Medication Check-off toggle, Dietary preference, Teen Privacy Shield / High-Contrast quick toggles, and a custom **Starter Medication Builder** (Morning/Afternoon/Evening/Night slots).
3. **Step 3 — Live Dynamically Populated Workspace:** Launches all 22 MEDVITA modules for the newly registered patient profile—populated with their entered vitals, emergency contacts, medications, caregiver tasks, and Free-tier quota banner (`1/1 slots`) + contextual upgrade gates.
4. **Step 4 — Subscription Portal & Payment Checkout Interface:** Compares Care Free vs. Family Plus / Care Pro / Clinic B2B with Monthly/Annual toggle (`Save ~33%`), opens a Razorpay-style Checkout modal (**UPI / Autopay QR, Card, Netbanking**, transparent *"Sandbox Payment Simulation — No real charge processed"* banner), activates **`Family Plus Active`**, and immediately unlocks multi-member additions (`1/6 slots`).

### B. All Four Clinical Life-Stage Modules
| Life Stage | Sample Persona | Every Implemented Clinical Record & Workflow |
| :--- | :--- | :--- |
| **Infant & Child Health** | `Aarav Sharma (9m)` & `Vihaan Mehta (8y)` | Milk quantity, breastfeeding & formula logs; bowel/loose motion frequency, vomiting frequency, fever temperature, urination & wet diapers; sleep tracking; weight & height measurements with trend charts; vaccination history & schedule reminders; developmental milestones; pediatric consultation records & summaries. |
| **Adolescent Health** | `Ananya Sharma (16y)` & `Kabir Nair (16y)` | Gender-appropriate pathways: female menstrual tracking, calendar, cycle duration chart, flow & symptom logs excluded from male/shared summaries; male puberty & physical/sexual wellness education; acne, hygiene, emotional wellbeing, nutrition, exercise, and sleep logs; **Adolescent Privacy Shield** keeping private personal journal notes out of general family/caregiver views. |
| **Adult Health** | `Priya Sharma (42y)` | Hypertension & Type 2 diabetes tracking, Systolic/Diastolic BP monitoring, fasting/post-meal blood glucose logs, weight, activity/exercise minutes, nutrition, sleep, medication adherence, lab records, preventive checks, and doctor appointments. |
| **Elderly Care** | `Rajesh Sharma (72y)` | Chronic condition monitoring, polypharmacy management, symptom logs (**vomiting, loose motions, fever, pain, dizziness, falls, breathlessness**), **appetite & hydration**, sleep, **walking frequency & mobility**, BP & blood glucose trends, hospitalization & discharge history, caregiver shift assignments, ICE emergency contacts, and structured **Health Handover** generator. |

### C. Complete 22-Module Platform Directory
1. **Overview Dashboard** — Patient summary strip (`Today's care summary`), interactive family Care Orbit switcher, sparkline vitals cards, primary trend chart, medication quick-toggles, urgent-symptom safety banners, quick task completion, and visit-prep entry point.
2. **My Health Profile** — Complete demographic record, allergies banner, blood group, conditions, surgical history, physician/hospital details, dietary & lifestyle context, caregiver phone numbers, and edit modal.
3. **Child Health** — Dedicated infant/school-age logging cards, age-appropriate milestone tracker, immunization schedule, and growth trend panel.
4. **Adolescent Health** — Gender-scoped clinical pathways, educational guidance, cycle/acne/wellbeing logs, and strict private-entry isolation controls.
5. **Adult Health** — Chronic BP/glucose correlation panel, preventive reminders, lab history link-ins, and consultation prep shortcuts.
6. **Elderly Care** — Frailty/fall-risk monitoring bar, vital summary, hospital admission/discharge view, one-click `SOS · CALL AMBULANCE`, and caregiver coordination.
7. **Medical History** — Full filterable timeline across dates, categories, sources (`Verified`, `Unverified`, `Demo`), document attachments, and add/edit/delete workflows.
8. **Medical Documents & OCR** — Local PDF/PNG/JPG/TXT uploads (demo limit `1.5 MB`; Supabase account limit `4 MB`), file validation, instant preview, download, search, delete + **Lab Report PDF Auto-Parser** preview + client/local English OCR (`PDF.js` & `Tesseract.js` WASM in `public/ocr/`) extracting separated date/patient/medicine/lab/finding candidates.
9. **Medication Management** — Active prescriptions with strength/dosage, frequency, prescribing doctor, start/end dates, refill counts; automatic grouping into **Morning, Afternoon, Evening, and Night** schedules; Taken/Missed/Paused/Discontinued buttons; duplicate & missing-prescriber caution banners; administration history log; opt-in **Partner Pharmacy Refill** link preview.
10. **AI Health Intelligence** — Deterministic frontend organizer (or server-gated AI summary in `/account/patients/[patientId]` when `AI_GATEWAY_API_KEY` is present) with 7 curated clinical prompts + custom question input, longitudinal comparisons, symptom frequency, missing-data identification, saved reports log, and `.txt`/print export.
11. **Remedies & Wellness** — Profile-aware holistic guidance filtered cleanly with medical precaution banners, search, category filters, and personal plan saving.
12. **Exercise** — Age-calibrated mobility, balance, walking, flexibility, and strength suggestions + custom weekly goals, dated completion logging, progress meters, and undo controls.
13. **Food & Nutrition** — Age/condition/allergy-aware breakfast, lunch, dinner, snack, and hydration suggestions + meal preferences and log tracking.
14. **Habits & Lifestyle** — Sleep, hydration, stress management, hygiene, walking, and adherence habit goals with streak & weekly progress tracking.
15. **Medical Calendar** — Interactive **Month, Week, Day, and Agenda** views; doctor visits, hospital admissions/discharges, lab tests, vaccinations, follow-ups, caregiver shifts, and medication reminders; recurrence (`daily`/`weekly`/`monthly`), duplicate detection, status completion/cancellation, and **`.ics` calendar export** (`/account/calendar/export`).
16. **Caregiver Management** — Multi-caregiver directory with role/permission definitions, daily care task assignment & completion/missed tracking, **21:00 WhatsApp Guardian Digest** preview with simulated `TAKEN` logging, activity log, and downloadable **Health Handover Snapshots**.
17. **Doctor Dashboard** — Household patient switcher, longitudinal history review, shared meds/labs/trends (excluding private teen records), follow-up scheduling, **Clinician-Authored Clinical Notes** strictly separated from patient notes & AI content, consultation report export, and **Clinic B2B 14-Day QR Trial Pass (`MEDVITACLINIC14`)** generator.
18. **Hospital Records** — Dedicated view of admissions, discharge summaries, OPD visits, and linked laboratory/imaging documents.
19. **Emergency Assistance** — High-visibility banner, configured regional/national ambulance numbers (`108` / `112`) with confirmation & `tel:` dial action, Primary & Secondary Caregiver calling cards, verified Medical Emergency ICE Card (blood group, allergies, chronic conditions, doctor/hospital), user-initiated geolocation coordinates disclosure, and honest escalation log.
20. **Analytics & Reports** — Multi-metric interactive SVG charts (`Blood pressure` dual systolic/diastolic, `Blood glucose`, `Weight`, `Temperature`, `Sleep`, `Menstrual cycle duration`) with `7D / 14D / 30D / All` ranges, hover crosshair + tooltip, keyboard scrubbing (`ArrowLeft`/`ArrowRight`/`Home`/`End`), summary stat strip (Latest / Average / Range), symptom frequency breakdown, medication adherence percentage, wellness progress comparison, and browser Print/PDF clinical summary export.
21. **Notifications** — Categorized alert inbox, read/unread toggle, category filtering, badge counters, and notification preference switches.
22. **Settings** — Quick patient switching, UI navigation translation (**English, Hindi, Kannada**), Display Themes (**Light, Dark, High Contrast**), Large Text scaling toggle, privacy reminders, configurable emergency number, JSON backup download, and confirmed Reset to original synthetic data.

---

## Authenticated Account Workspace & Security Architecture

Separate from `/` (public frictionless presentation workspace), `/login` and `/account/*` provide multi-tenant Supabase Postgres storage and server enforcement:

| Route | Function |
| :--- | :--- |
| `/pricing` | Public 4-tier pricing comparison (`Monthly` vs. `Annual`), Free vs. Paid matrix & ethical safety guarantees |
| `/login`, `/reset-password`, `/update-password` | Supabase Auth email/password sign-in, signup, and verified recovery flows |
| `/account` | Household dashboard, patient profile creation (enforced against Free 1-profile vs. Paid plan entitlements), DPDP account deletion request & `/api/account/export` JSON portability |
| `/account/billing` | Live subscription status, quota progress meters, Clinic trial promo redemption (`/api/billing/redeem-trial`), Razorpay checkout (`/api/billing/checkout`), and cancellation confirmation (`/api/billing/cancel`) |
| `/account/patients/[patientId]` & `/reports` | Life-stage patient records, medicine schedules, OCR uploads, AI consultation brief, and printable 7/30/90/365-day clinical reports |
| `/account/care`, `/account/calendar`, `/account/notifications`, `/account/security` | Shared caregiver shift tasks, `.ics` calendar feed, notification preferences, and MFA/TOTP enrollment |
| `/account/doctor` & `/account/doctor/patients/[patientId]` | Verified doctor portal for consented read-only patient review and clinician-entered notes |
| `/account/admin` | Role-restricted administrator verification & account deletion review queue |
| `/privacy`, `/terms`, `/refund-policy` | DPDP Act 2023 privacy policy, non-SaMD clinical terms, and subscription refund/cancellation policy |

### Technical Security Posture
- **PostgreSQL Row-Level Security (RLS):** Tenant-isolated ownership, collaborator scoping, Adolescent private journal exclusion from family/doctor queries, and read-only `subscriptions` visibility (`INSERT`/`UPDATE`/`DELETE` restricted strictly to verified server/webhook callers).
- **Cryptographic Payment Security:** Server-authoritative minor-unit pricing (`paise`), constant-time `crypto.timingSafeEqual` verification on Razorpay webhooks (`/api/billing/webhook`) and client checkout verification (`/api/billing/verify`), plus strict replay idempotency via `webhook_events`.
- **HTTP & XSS Defense:** Strict Content Security Policy (`default-src 'self'`), `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, Zod schema validation, and download/filename sanitization (`src/lib/security/sanitize.ts`).

---

## Verification Status

Validated against clean `npm` runs:
- **Unit & Integration Tests:** **252 passing tests across 44 Vitest files** (`npm test`), covering demo workflows, 4-step customer onboarding & billing entitlements, Razorpay HMAC-SHA256 webhook verification & replay idempotency, patient access control, OCR candidate extraction, report generation, and security audit assertions.
- **Static & Build Checks:** Clean ESLint (`npm run lint`), TypeScript (`npm run typecheck`), and production Next.js 16 Turbopack build (`npm run build`) across all 29 routes.
- **Database Schema & RLS (`supabase/`):** Tested migration lineage including billing entitlements (`20261211000000_subscriptions_and_entitlements.sql`, `20261211000100_clinic_promo_codes.sql`) and pgTAP policy suites (`supabase/tests/`).

---

## Quick Start & Environment Configuration

Requirements: **Node.js >= 22** and **npm**.

```bash
git clone https://github.com/Arya99908/medvita-healthcare-platform.git
cd medvita-healthcare-platform
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The root interactive workspace, onboarding portal, `/pricing`, and legal routes run out of the box with zero external API keys required.

To connect Supabase Auth, Database RLS, AI Visit Summaries, or live Razorpay billing:

```bash
cp .env.example .env.local
```

Configure in `.env.local` (and Vercel project environment variables for production):
- `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- Server-only secrets (never exposed to browser code or committed): `SUPABASE_SERVICE_ROLE_KEY`, optional `AI_GATEWAY_API_KEY` + `MEDVITA_AI_MODEL`, optional `RAZORPAY_KEY_ID` + `RAZORPAY_KEY_SECRET` + `RAZORPAY_WEBHOOK_SECRET`.

### Checks
```bash
npm run lint
npm run typecheck
npm test
npm run build
```

---

## Project Map

```text
src/app/                  Next.js App Router pages, legal routes, API endpoints & account views
src/components/demo/      22-module workspace, Chart engine, Onboarding & Payment portal, Shark Tank panels
src/lib/billing/          Canonical subscription tiers, INR/USD/paise pricing, entitlement checks & rate limiting
src/lib/demo/             6 synthetic life-stage profiles, selectors, date logic & consultation report builder
src/lib/security/         Input/filename sanitization & server security helpers
supabase/migrations/      PostgreSQL schema, RLS policies, billing & promo code migrations
supabase/tests/           pgTAP RLS isolation and policy test suites
docs/                     Market & Revenue Prospectus PDF, architecture & delivery docs
tests/                    Cross-app integration and audit suites
```

---

## Copyright & Authorship Footer

Every application route displays:
`© 2026 MedVita. All Rights Reserved. Original software, source code, design and documentation. Unauthorised reproduction or distribution is prohibited. Created by Rahul Arya AV`
