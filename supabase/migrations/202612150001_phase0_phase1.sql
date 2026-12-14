-- StockSense Phase 0 + Phase 1
-- Run in Supabase SQL Editor after creating the project.
-- Money columns use paise (integer) where stored as *_paise.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.risk_rules (
  user_id uuid primary key references auth.users(id) on delete cascade,
  capital_paise bigint not null check (capital_paise >= 0),
  risk_per_trade_paise bigint not null check (risk_per_trade_paise > 0),
  daily_loss_limit_paise bigint not null check (daily_loss_limit_paise > 0),
  max_trades_per_day integer not null check (max_trades_per_day > 0),
  segment text not null check (segment in ('equity-intraday','equity-delivery','futures','options')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.trade_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  symbol text not null,
  segment text not null check (segment in ('equity-intraday','equity-delivery','futures','options')),
  direction text not null check (direction in ('long','short')),
  entry_price numeric(18,4) not null check (entry_price > 0),
  stop_loss_price numeric(18,4) not null check (stop_loss_price > 0),
  target_price numeric(18,4) not null check (target_price > 0),
  quantity integer not null check (quantity > 0),
  lot_size integer not null default 1 check (lot_size > 0),
  setup text,
  reason text,
  source text check (source in ('self','social','news','other')),
  verdict text not null check (verdict in ('PASS','RESIZE','STOP')),
  corrected_quantity integer not null check (corrected_quantity >= 0),
  planned_loss_paise bigint not null,
  planned_profit_paise bigint not null,
  estimated_charges_paise bigint not null,
  breakeven_price numeric(18,4) not null,
  override_reason text,
  result_pnl_paise bigint,
  checked_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.agent_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  trade_plan_id uuid references public.trade_plans(id) on delete cascade,
  run_type text not null default 'trade_check',
  verdict text check (verdict in ('PASS','RESIZE','STOP')),
  explanation text,
  model_provider text,
  model_name text,
  created_at timestamptz not null default now()
);

create table if not exists public.agent_steps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  agent_run_id uuid not null references public.agent_runs(id) on delete cascade,
  agent text not null,
  tool text not null,
  status text not null check (status in ('pass','warn','stop')),
  summary text not null,
  output jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null,
  entity_type text,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.consents (
  user_id uuid not null references auth.users(id) on delete cascade,
  purpose text not null,
  granted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, purpose)
);

alter table public.profiles enable row level security;
alter table public.risk_rules enable row level security;
alter table public.trade_plans enable row level security;
alter table public.agent_runs enable row level security;
alter table public.agent_steps enable row level security;
alter table public.audit_logs enable row level security;
alter table public.consents enable row level security;

-- Idempotent policy creation for reruns in SQL Editor.
do $$
declare
  t text;
begin
  foreach t in array array['profiles','risk_rules','trade_plans','agent_runs','agent_steps','audit_logs','consents']
  loop
    execute format('drop policy if exists "%s_select_own" on public.%I', t, t);
    execute format('drop policy if exists "%s_insert_own" on public.%I', t, t);
    execute format('drop policy if exists "%s_update_own" on public.%I', t, t);
    execute format('drop policy if exists "%s_delete_own" on public.%I', t, t);
  end loop;
end $$;

create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "profiles_delete_own" on public.profiles for delete using (auth.uid() = id);

create policy "risk_rules_select_own" on public.risk_rules for select using (auth.uid() = user_id);
create policy "risk_rules_insert_own" on public.risk_rules for insert with check (auth.uid() = user_id);
create policy "risk_rules_update_own" on public.risk_rules for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "risk_rules_delete_own" on public.risk_rules for delete using (auth.uid() = user_id);

create policy "trade_plans_select_own" on public.trade_plans for select using (auth.uid() = user_id);
create policy "trade_plans_insert_own" on public.trade_plans for insert with check (auth.uid() = user_id);
create policy "trade_plans_update_own" on public.trade_plans for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "trade_plans_delete_own" on public.trade_plans for delete using (auth.uid() = user_id);

create policy "agent_runs_select_own" on public.agent_runs for select using (auth.uid() = user_id);
create policy "agent_runs_insert_own" on public.agent_runs for insert with check (auth.uid() = user_id);
create policy "agent_runs_update_own" on public.agent_runs for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "agent_runs_delete_own" on public.agent_runs for delete using (auth.uid() = user_id);

create policy "agent_steps_select_own" on public.agent_steps for select using (auth.uid() = user_id);
create policy "agent_steps_insert_own" on public.agent_steps for insert with check (auth.uid() = user_id);
create policy "agent_steps_update_own" on public.agent_steps for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "agent_steps_delete_own" on public.agent_steps for delete using (auth.uid() = user_id);

create policy "audit_logs_select_own" on public.audit_logs for select using (auth.uid() = user_id);
create policy "audit_logs_insert_own" on public.audit_logs for insert with check (auth.uid() = user_id);
create policy "audit_logs_update_own" on public.audit_logs for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "audit_logs_delete_own" on public.audit_logs for delete using (auth.uid() = user_id);

create policy "consents_select_own" on public.consents for select using (auth.uid() = user_id);
create policy "consents_insert_own" on public.consents for insert with check (auth.uid() = user_id);
create policy "consents_update_own" on public.consents for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "consents_delete_own" on public.consents for delete using (auth.uid() = user_id);

create index if not exists trade_plans_user_checked_idx on public.trade_plans(user_id, checked_at desc);
create index if not exists agent_runs_user_created_idx on public.agent_runs(user_id, created_at desc);
create index if not exists agent_steps_run_idx on public.agent_steps(agent_run_id);
create index if not exists audit_logs_user_created_idx on public.audit_logs(user_id, created_at desc);
