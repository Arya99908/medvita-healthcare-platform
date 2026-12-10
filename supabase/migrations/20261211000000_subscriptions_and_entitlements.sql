-- Subscription tiers & idempotent billing webhook tracking for MEDVITA
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_tier text not null default 'free' check (plan_tier in ('free', 'family_plus', 'care_pro', 'clinic_b2b')),
  billing_cycle text not null default 'monthly' check (billing_cycle in ('monthly', 'annual')),
  status text not null default 'active' check (status in ('trialing', 'active', 'past_due', 'canceled')),
  provider text not null default 'razorpay' check (provider in ('razorpay', 'stripe', 'sandbox')),
  provider_customer_id text,
  provider_subscription_id text,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint subscriptions_user_unique unique (user_id)
);

create index if not exists idx_subscriptions_provider_sub
  on public.subscriptions(provider_subscription_id)
  where provider_subscription_id is not null;

alter table public.subscriptions enable row level security;

-- Authenticated owners may only read their own subscription; mutations happen exclusively via verified server webhooks / service role.
drop policy if exists "subscriptions_select_own" on public.subscriptions;
create policy "subscriptions_select_own"
  on public.subscriptions
  for select
  to authenticated
  using (auth.uid() = user_id);

-- Webhook replay & idempotency ledger (service-role only)
create table if not exists public.billing_webhook_events (
  event_id text primary key,
  provider text not null check (provider in ('razorpay', 'stripe')),
  event_type text not null,
  payload_summary jsonb not null default '{}'::jsonb,
  processed_at timestamptz not null default now()
);

alter table public.billing_webhook_events enable row level security;
