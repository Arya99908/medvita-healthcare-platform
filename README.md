# MEDVITA

**Your Health. Your Life. One Connected Ecosystem.**

MEDVITA is a family health record and daily care coordination web app built with Next.js 16 and Supabase. Instead of spreading a household's prescriptions, baby feedings, blood pressure logs, and caregiver notes across separate apps and chat threads, each family member keeps an age-appropriate record under shared household coordination.

- **Live deployment:** [medvita-healthcare-platform.vercel.app](https://medvita-healthcare-platform.vercel.app)
- **Plans & pricing:** [medvita-healthcare-platform.vercel.app/pricing](https://medvita-healthcare-platform.vercel.app/pricing)
- **Pitch deck (PPTX):** [`docs/MEDVITA_SCI-MTK-002.pptx`](docs/MEDVITA_SCI-MTK-002.pptx)
- **Market prospectus (PDF):** [`docs/MEDVITA-Shark-Tank-Market-and-Revenue-Prospectus.pdf`](docs/MEDVITA-Shark-Tank-Market-and-Revenue-Prospectus.pdf)
- **Legal & disclosures:** [`/privacy`](https://medvita-healthcare-platform.vercel.app/privacy) | [`/terms`](https://medvita-healthcare-platform.vercel.app/terms) | [`/refund-policy`](https://medvita-healthcare-platform.vercel.app/refund-policy)

---

## Why We Built This

In India, more than one in three adults in the national ICMR-INDIAB study had hypertension, often alongside diabetes. Yet most of the daily work happens at home across working adults, ageing parents, spouses, and hired caregivers—not inside a hospital portal.

Three practical problems keep showing up before clinic visits:

1. **Scattered home history:** Families walk into a short outpatient consultation with paper prescriptions, a photo of a glucometer in chat, and a handwritten dose note on another relative's phone.
2. **Shift handovers break down:** When one family member leaves for work and a sibling or home nurse steps in, there is no simple record of whether an evening tablet was taken, how much water an older parent drank, or whether dizziness occurred earlier that week.
3. **Teens need privacy inside shared plans:** Sharing a family subscription should not let other relatives read an adolescent's menstrual log or personal wellbeing journal.

MEDVITA keeps each generation on a tailored record inside the same household account, with clear role boundaries and pre-visit summaries a doctor can scan quickly.

---

## Clinical Safety, Privacy & Non-SaMD Scope

- **Not a medical device:** MEDVITA is built for personal health organisation and visit preparation, not Software as a Medical Device (SaMD). AI outputs separate recorded observations from missing data, do not generate diagnoses, and never alter prescriptions.
- **Synthetic demo records:** All six built-in family personas (`Aarav Sharma`, `Vihaan Mehta`, `Ananya Sharma`, `Kabir Nair`, `Priya Sharma`, `Rajesh Sharma`) and uploaded samples on `/` contain fictional data only.
- **Safety stays outside paywalls:** The Emergency ICE Card (conditions, verified/reported allergies, blood group, medicines, contacts), `tel:` 112/108 dialler links, core daily dose lists, and Light / Dark / High-Contrast themes remain free for every user.
- **Privacy & downgrade protection:** Minor onboarding collects guardian attestation under India's Digital Personal Data Protection (DPDP) Act, 2023. Sensitive adolescent entries stay isolated from caregiver handovers, doctor summaries, and shared family exports. Cancelling a paid subscription never hides or deletes stored records—users retain read access and JSON export via `/api/account/export`.

---

## Workspace Modules & Core Features

### Interactive Prototype (`/`)
The root workspace launches without a login wall so families or evaluators can test all `22` modules immediately in Light, Dark, or High-Contrast themes (with `English`, `Hindi`, and `Kannada` menu labels and `⌘K` workspace search):

- **Overview & My Health Profile:** Active family switcher across `6` profiles (plus custom onboarded profiles), daily Care Pulse metrics, dose quick-toggles, demographic card, verified allergy header, and attending clinician/hospital contacts.
- **Four Life Stages (`Child Health`, `Adolescent Health`, `Adult Health`, `Elderly Care`):**
  - *Infant & Child (`Aarav 9m`, `Vihaan 8y`):* Formula/breastfeeding ml logs, bowel/vomiting/wet-diaper counts, temperature, sleep, height/weight tracking, vaccinations, and developmental milestones.
  - *Adolescent (`Ananya 16y`, `Kabir 16y`):* Female menstrual calendar & flow logs, male puberty/hygiene/emotional guides, acne/wellbeing tracking, and an Adolescent Privacy Shield keeping private entries out of shared views.
  - *Adult (`Priya 42y`):* Hypertension blood pressure, fasting/post-meal glucose, weight, sleep, preventive screenings, and consultation preparation.
  - *Elderly (`Rajesh 72y`):* Falls, dizziness, pain, breathlessness, appetite, hydration, walking/mobility, hospital notes, shift handovers, and SOS emergency access.
- **Medical History & Hospital Records:** Filterable chronological timeline across observations, admissions, discharges, specialist visits, and attachments.
- **Medical Documents & Local OCR:** Upload `PDF`, `PNG`, `JPEG`, or `TXT` files (`1.5 MB` demo / `4 MB` account), inspect original images/text/PDFs cleanly in-browser, download/delete files, review manual extraction fields, test the Smart Lab PDF Auto-Parser (`Confirm & Log` to Analytics), and run local WebAssembly `PDF.js` + `Tesseract.js` OCR in connected accounts.
- **Medications & Partner Refill Preview:** Add prescriptions with dosage, prescribing doctor, start/end dates, refill reminders, and `Morning / Afternoon / Evening / Night` slots; track `Taken` / `Missed` doses; see duplicate/incomplete-record review prompts; and preview optional pharmacy hand-offs.
- **AI Health Intelligence:** Deterministic demonstration visit-prep engine on `/` (and consent-gated Vercel AI Gateway summaries in `/account`) separating verified facts from missing records with `.txt` export.
- **Wellness Suite (`Remedies & Wellness`, `Exercise`, `Food & Nutrition`, `Habits & Lifestyle`):** Searchable guidance with medical precaution notices, allergy-aware meal ideas, weekly goals, `Day / Week / Month` completion progress, undo, and monthly wellness reports.
- **Medical Calendar, Caregiver Management, Doctor Dashboard & Hospital Records:** `Month / Week / Day / Agenda` views with `.ics` export, task assignment/tick-off, printable Health Handovers (private teen logs excluded), `21:00` WhatsApp Guardian Digest quick-reply simulation, separated `Doctor-entered` clinical notes, and `14`-day Clinic QR pass issuance (`MEDVITACLINIC14`).
- **Analytics, Notifications, Emergency Assistance & Settings:** `7D / 14D / 30D / All` interactive SVG charts across `15` measurements (including Dual-Line Systolic/Diastolic BP) with keyboard arrow scrubbing, report print/PDF exports, notification triage, Light/Dark/High-Contrast/Large-Text settings, `112/108` config, full JSON export, and reset.
- **Customer Onboarding Demo & Sandbox Checkout:** 4-step walkthrough allowing anyone to simulate signup, register a senior or relative with live BMI and caretaker contacts, preview the Free 1-profile limit, and test Razorpay-style UPI QR, Card, or Netbanking checkout to unlock `Family Plus` (`6` slots).

---

## Commercial Model & Subscription Architecture

Pricing and server quotas live in [`src/lib/billing/plans.ts`](src/lib/billing/plans.ts) and are backed on the server by Postgres tables (`subscriptions`, `billing_webhook_events`, `trial_promo_codes`, `trial_redemptions`):

| Plan | Monthly | Annual | Intended Use | Key Entitlements |
| :--- | :---: | :---: | :--- | :--- |
| **Care Free** | **₹0** | **₹0** | Single profile & safety baseline | 1 profile, Emergency ICE Card & dialler, up to 5 active meds, 30-day vital logs (7D chart), 5 documents (`25 MB`), 5 events, 2 habits, 1 AI summary preview/mo, full accessibility themes |
| **Family Plus** | **₹249/mo** | **₹1,999/yr** | Multi-generational households *(~₹28/member/mo for 6)* | Up to 6 family profiles, Adolescent Privacy Shield, unlimited meds/logs, 7D–All Dual-Line BP charts + PDF export, 4 caregivers & handovers, `5 GB` vault + OCR, unlimited AI briefs, recurring `.ics` sync, 14-day trial |
| **Care Pro** | **₹499/mo** | **₹3,999/yr** | Intensive eldercare & home nursing | Up to 12 profiles, unlimited caregivers, `25 GB` document archive, priority missed-task escalation history |
| **Clinic B2B** | **₹999/mo** | **₹9,990/yr** | Outpatient clinicians & clinics | Verified Doctor Dashboard, separate clinician notes, `10` co-branded 14-day Family Plus QR passes per month |

Invited caregivers (`/account/care`) and verified doctors (`/account/doctor`) helping on a household's shared profile do not need a personal paid subscription.

---

## Pitch Presentation Deck (MEDTANK 2026 · SCI-MTK-002)

The presentation package is checked in at [`docs/MEDVITA_SCI-MTK-002.pptx`](docs/MEDVITA_SCI-MTK-002.pptx) (`63` slides total: `26` visible stage slides plus `37` hidden appendix and offline-backup slides `27–63`), backed by [`docs/MEDVITA-Shark-Tank-Market-and-Revenue-Prospectus.pdf`](docs/MEDVITA-Shark-Tank-Market-and-Revenue-Prospectus.pdf).

| Slide Group | Coverage |
| :--- | :--- |
| **Slides 01 – 03** | Unified healthcare companion framing, distant parent-monitoring gap, and age-adaptive household profile structure |
| **Slides 04 – 17** | End-to-end walkthrough across Overview, Health Profile, Child Health, Adolescent Privacy, Adult/Elderly Care, Timeline, Documents & Medications, AI Intelligence, Wellness & Calendar, Caregiver Tasks, Doctor Dashboard & Hospital Records, Emergency ICE, Analytics, Notifications, and Settings |
| **Slides 18 – 19** | `₹5.48/day` (`₹1,999/yr`) Family Plus breakdown alongside simulated Account Setup and UPI/Card checkout |
| **Slides 20 – 26** | India disease prevalence context, `33.7 crore` household funnel assumptions, illustrative `1,00,000`-family (`₹19.99 Cr`) scale math, Year-3 base operating forecast (`34,669` paying households / `₹4.13 Cr` revenue / `₹20.34L` operating profit), prospectus-vs-forecast reconciliation, proposed 90-day `100`-household pilot protocol, and close |
| **Slides 27 – 63** | Hidden Q&A appendix: embedded `04:00` walkthrough film (`Slide 27`), India-first / Indonesia research conditions, 10-clinic funnel, 5-month unit payback & sensitivity cases, `₹1 Cr` allocation split, 22-module live-vs-simulated matrix, DPDP/CDSCO/ABDM review items, offline fallback screens, and citations |

---

## Authenticated Backend, Billing & Security

Separate from `/` (public demo mode), `/login` and `/account/*` enforce Supabase Auth, PostgreSQL Row-Level Security (RLS), and server-side verification:

| Route Group | Purpose |
| :--- | :--- |
| `/pricing` | Public tier comparison with Monthly/Annual billing toggle and always-free safety guarantees |
| `/login`, `/reset-password`, `/update-password`, `/account/security` | Email/password auth, password recovery, and MFA/TOTP enrollment |
| `/account`, `/account/patients/[patientId]`, `/api/account/export` | RLS-protected household records, medicines, client-side OCR, AI summaries, multi-range reports, deletion requests, and portable JSON export |
| `/account/care`, `/account/calendar`, `/account/doctor`, `/account/admin` | Shared caregiver shift tasks, `.ics` calendar export, verified doctor portal, and clinician verification queue |
| `/account/billing`, `/api/billing/*` | Active plan & quota meters, clinic promo redemption (`MEDVITACLINIC14` / `SHARKTANK30`), checkout, cancel, and HMAC-SHA256 `crypto.timingSafeEqual` webhooks backed by `billing_webhook_events` |
| `/privacy`, `/terms`, `/refund-policy` | DPDP Act 2023 disclosures, non-SaMD scope, and subscription cancellation terms |

All `55` tables in Supabase `public` enforce active Row-Level Security, verified via the pgTAP suite (`255` assertions in [`supabase/tests/rls_access.test.sql`](supabase/tests/rls_access.test.sql)), alongside strict HTTP CSP/HSTS/`X-Frame-Options` headers in [`next.config.ts`](next.config.ts).

---

## Local Development & Verification

Requirements: **Node.js >= 22** and **npm**.

```bash
git clone https://github.com/Arya99908/medvita-healthcare-platform.git
cd medvita-healthcare-platform
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The workspace, onboarding portal, `/pricing`, and legal pages work locally without external keys. To enable live Supabase persistence, AI Gateway summaries, or Razorpay billing:

```bash
cp .env.example .env.local
```

Configure `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, server-only `SUPABASE_SERVICE_ROLE_KEY`, optional `AI_GATEWAY_API_KEY` + `MEDVITA_AI_MODEL`, and optional Razorpay keys. Never commit `.env.local` or expose secret keys to client components.

```bash
npm run lint        # ESLint check
npm run typecheck   # TypeScript check
npm test            # Vitest suite (254 tests across 44 files)
npm run build       # Production Next.js build across all routes
```

---

## Repository Structure

```text
src/app/                  Next.js App Router pages, billing/export API routes, legal pages & CSS
src/components/demo/      22-module demo workspace, interactive SVG charts, onboarding portal & tests
src/lib/billing/          Subscription catalog, server entitlements, Razorpay & rate-limit helpers
src/lib/demo/             Synthetic profiles, selectors, date utilities & deterministic summaries
src/lib/security/         Input, header & download filename sanitization utilities
supabase/migrations/      48 PostgreSQL migrations covering clinical tables, billing & RLS policies
supabase/tests/           255-assertion pgTAP RLS verification suite
docs/                     Pitch presentation (PPTX), market prospectus (PDF), architecture & setup docs
tests/                    Cross-module integration and verification tests
```

---

## Authorship & License Notice

Every application route displays the footer:
`© 2026 MedVita. All Rights Reserved. Original software, source code, design and documentation. Unauthorised reproduction or distribution is prohibited. Created by Rahul Arya AV`
