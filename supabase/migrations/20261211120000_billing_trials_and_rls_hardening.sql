-- Extend subscriptions with trial/promo tracking + RLS-protected clinic promo codes
alter table public.subscriptions
  add column if not exists trial_ends_at timestamptz;

alter table public.subscriptions
  drop constraint if exists subscriptions_provider_check;

alter table public.subscriptions
  add constraint subscriptions_provider_check
  check (provider in ('razorpay', 'stripe', 'promo', 'demo', 'sandbox'));

create table if not exists public.trial_promo_codes (
  code text primary key,
  plan_tier text not null check (plan_tier in ('family_plus', 'care_pro', 'clinic_b2b')),
  trial_days integer not null check (trial_days > 0 and trial_days <= 90),
  clinic_name text not null,
  max_uses integer not null default 100 check (max_uses > 0),
  used_count integer not null default 0 check (used_count >= 0),
  expires_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.trial_promo_codes enable row level security;

create table if not exists public.trial_redemptions (
  id uuid primary key default gen_random_uuid(),
  code text not null references public.trial_promo_codes(code) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  redeemed_at timestamptz not null default now(),
  constraint trial_redemptions_user_code_unique unique (code, user_id)
);

create index if not exists idx_trial_redemptions_user
  on public.trial_redemptions(user_id);

alter table public.trial_redemptions enable row level security;

drop policy if exists "trial_redemptions_select_own" on public.trial_redemptions;
create policy "trial_redemptions_select_own"
  on public.trial_redemptions
  for select
  to authenticated
  using (auth.uid() = user_id);

-- Seed pilot trial codes cleanly (safe idempotent upsert)
insert into public.trial_promo_codes (code, plan_tier, trial_days, clinic_name, max_uses)
values
  ('MEDVITACLINIC14', 'family_plus', 14, 'Founding Partner Pediatric & Geriatric Clinics', 500),
  ('SHARKTANK30', 'family_plus', 30, 'Medical Shark Tank Jury & Pilot Showcase', 250)
on conflict (code) do nothing;
