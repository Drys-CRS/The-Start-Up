-- Managed systems foundation: reviews, monthly plans, support requests, hours
-- and security checks. Additive. Foreign keys default to NO ACTION on purpose:
-- deleting a deal must never take its billing or time records with it.

-- 1. Deals: what kind, and what was agreed at signing
alter table public.scope_locks
  add column kind text not null default 'build' check (kind in ('build','review')),
  add column vertical text,
  add column plan_tier text,
  add column plan_price_usd numeric,
  add column terms_version text,
  add column warranty_ends_at timestamptz,
  add column email_lc text generated always as (lower(btrim(email))) stored;
alter table public.scope_locks alter column tier drop default;
alter table public.scope_locks alter column monthly_support_usd drop default;
create index scope_locks_email_lc_idx on public.scope_locks (email_lc);
create index scope_locks_kind_idx on public.scope_locks (kind, created_at desc);

-- 2. Stripe webhook idempotency. processed_at is separate from the insert so a
--    failed attempt can be retried by Stripe instead of being swallowed.
create table public.stripe_events (
  id text primary key,
  type text not null,
  livemode boolean not null default false,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  note text
);
create index stripe_events_received_idx on public.stripe_events (received_at);

-- 3. Managed plans: a mirror of each Stripe subscription. status is Stripe's
--    own value with no check, and a deal may hold more than one row: refusing
--    either would lose sight of a subscription that is charging someone.
create table public.managed_plans (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  scope_lock_id uuid not null references public.scope_locks(id),
  email text not null,
  tier text not null,
  source text not null check (source in ('build','review','existing')),
  status text not null,
  amount_cents integer not null,
  currency text not null default 'usd',
  stripe_customer_id text not null,
  stripe_subscription_id text not null unique,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  started_at timestamptz,
  min_term_ends_at timestamptz,
  canceled_at timestamptz,
  raw jsonb
);
create index managed_plans_scope_lock_idx on public.managed_plans (scope_lock_id);
create index managed_plans_customer_idx on public.managed_plans (stripe_customer_id);
create index managed_plans_status_idx on public.managed_plans (status);

-- 4. Payments: recurring invoices as well as checkout sessions
alter table public.payments
  add column stripe_invoice_id text unique,
  add column managed_plan_id uuid references public.managed_plans(id);
create index payments_plan_idx on public.payments (managed_plan_id) where managed_plan_id is not null;

-- 5. Support requests. managed_plan_id is null for a warranty defect.
create table public.support_requests (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity (start with 1001) unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  scope_lock_id uuid not null references public.scope_locks(id),
  managed_plan_id uuid references public.managed_plans(id),
  requester_email text not null,
  opened_by text not null default 'customer' check (opened_by in ('customer','admin')),
  type text not null check (type in ('incident','question','change','defect')),
  subject text not null,
  body text not null,
  status text not null default 'open' check (status in ('open','in_progress','waiting','resolved')),
  response_target_hours integer,
  response_due_at timestamptz,
  first_response_at timestamptz,
  resolved_at timestamptz,
  improvement_month text check (improvement_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  due_warned_at timestamptz
);
create index support_requests_queue_idx on public.support_requests (status, response_due_at);
create index support_requests_deal_idx on public.support_requests (scope_lock_id, created_at desc);
create index support_requests_improvement_idx on public.support_requests (managed_plan_id, improvement_month)
  where improvement_month is not null;

alter table public.emails add column support_request_id uuid references public.support_requests(id);
create index emails_support_request_idx on public.emails (support_request_id) where support_request_id is not null;

-- 6. Hours. managed_plan_id set means the time counts as plan work.
create table public.time_entries (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  work_date date not null default current_date,
  minutes integer not null check (minutes > 0 and minutes <= 1440),
  category text not null check (category in ('review','build','support','improvement','security','ops')),
  note text,
  admin_email text not null,
  scope_lock_id uuid not null references public.scope_locks(id),
  managed_plan_id uuid references public.managed_plans(id),
  support_request_id uuid references public.support_requests(id)
);
create index time_entries_deal_idx on public.time_entries (scope_lock_id, work_date);
create index time_entries_plan_idx on public.time_entries (managed_plan_id, work_date) where managed_plan_id is not null;
create index time_entries_request_idx on public.time_entries (support_request_id) where support_request_id is not null;

-- 7. Monthly security checklist. items is a snapshot: [{key,label,done,note}]
create table public.security_checks (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  managed_plan_id uuid not null references public.managed_plans(id),
  period text not null check (period ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  checklist_version text not null,
  items jsonb not null default '[]'::jsonb,
  notes text,
  completed_at timestamptz,
  completed_by text,
  unique (managed_plan_id, period)
);

-- 8. RLS on, no policies, matching every other table: only the service-role
--    key used by server code can read or write.
alter table public.stripe_events    enable row level security;
alter table public.managed_plans    enable row level security;
alter table public.support_requests enable row level security;
alter table public.time_entries     enable row level security;
alter table public.security_checks  enable row level security;
