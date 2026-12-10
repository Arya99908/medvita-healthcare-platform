/**
 * Idempotent stage-seeding helper for Medical Shark Tank live backend demos (`/login -> /account`).
 * Creates strictly synthetic test accounts (Household Admin + Caregiver + Verified Doctor) via Supabase Admin API.
 *
 * Usage:
 *   NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... STAGE_DEMO_PASSWORD=... npx tsx scripts/seed-stage-accounts.ts
 */
import { createClient } from "@supabase/supabase-js";

async function run() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const password = process.env.STAGE_DEMO_PASSWORD;

  if (!url || !serviceKey || !password) {
    console.error(
      "Missing required environment variables: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and STAGE_DEMO_PASSWORD.",
    );
    process.exit(1);
  }

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const personas = [
    { key: "admin", email: "stage.family@medvita-demo.invalid", role: "Household Admin" },
    { key: "caregiver", email: "stage.caregiver@medvita-demo.invalid", role: "Assigned Caregiver" },
    { key: "doctor", email: "stage.doctor@medvita-demo.invalid", role: "Verified Physician" },
  ] as const;

  const userIds: Record<string, string> = {};
  const { data: existingList } = await admin.auth.admin.listUsers();

  for (const persona of personas) {
    const existing = existingList?.users?.find((u) => u.email === persona.email);
    if (existing) {
      userIds[persona.key] = existing.id;
      continue;
    }
    const { data: created, error } = await admin.auth.admin.createUser({
      email: persona.email,
      password,
      email_confirm: true,
      user_metadata: { stage_role: persona.role, synthetic_demo: true },
    });
    if (error || !created.user) {
      throw new Error(`Failed creating stage user ${persona.email}: ${error?.message}`);
    }
    userIds[persona.key] = created.user.id;
  }

  // Ensure Family Plus subscription is active for the synthetic Household Admin account.
  const now = new Date();
  const nextYear = new Date(now);
  nextYear.setDate(nextYear.getDate() + 365);

  await admin.from("subscriptions").upsert(
    {
      user_id: userIds.admin,
      plan_tier: "family_plus",
      billing_cycle: "annual",
      status: "active",
      provider: "demo",
      current_period_start: now.toISOString(),
      current_period_end: nextYear.toISOString(),
      cancel_at_period_end: false,
      updated_at: now.toISOString(),
    },
    { onConflict: "user_id" },
  );

  // Ensure verified doctor profile exists cleanly for `/account/doctor`.
  await admin.from("doctors").upsert(
    {
      user_id: userIds.doctor,
      display_name: "Dr. Meera Rao (Stage Demo)",
      specialty: "Internal Medicine & Geriatrics",
      organisation: "MEDVITA Pilot Geriatric Clinic",
      verification_status: "verified",
    },
    { onConflict: "user_id" },
  );

  console.log("Synthetic Shark Tank stage personas ready:", {
    householdAdminEmail: personas[0].email,
    caregiverEmail: personas[1].email,
    doctorEmail: personas[2].email,
  });
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
