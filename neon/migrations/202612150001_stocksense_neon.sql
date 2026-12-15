-- StockSense on Neon Postgres + Managed Better Auth
-- Run once in the Neon SQL Editor (or psql with the direct connection string)
-- AFTER enabling Managed Better Auth on the branch.
--
-- Differences from the legacy Supabase migrations in supabase/migrations/:
--   * user_id / profiles.id are TEXT (Better Auth user ids), with no FK to
--     auth.users. Account deletion cleanup is handled by the app/audit flow.
--   * RLS policies use auth.user_id() (Neon Data API), not auth.uid().
--   * The app server connects with DATABASE_URL and scopes every query by
--     the verified session user id; RLS below protects the optional Neon
--     Data API (PostgREST) path when it is enabled.
-- Money columns use paise (integer) where stored as *_paise.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id text primary key,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.risk_rules (
  user_id text primary key,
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
  user_id text not null,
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
  user_id text not null,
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
  user_id text not null,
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
  user_id text not null,
  action text not null,
  entity_type text,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.consents (
  user_id text not null,
  purpose text not null,
  granted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, purpose)
);










create index if not exists trade_plans_user_checked_idx on public.trade_plans(user_id, checked_at desc);
create index if not exists agent_runs_user_created_idx on public.agent_runs(user_id, created_at desc);
create index if not exists agent_steps_run_idx on public.agent_steps(agent_run_id);
create index if not exists audit_logs_user_created_idx on public.audit_logs(user_id, created_at desc);

create extension if not exists pgcrypto;

create table if not exists public.imports (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  source_name text,
  broker_hint text,
  format text check (format in ('executions','completed')),
  total_rows integer not null default 0,
  imported_rows integer not null default 0,
  failed_rows integer not null default 0,
  duplicate_rows integer not null default 0,
  unmatched_rows integer not null default 0,
  errors jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.trades (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  import_id uuid references public.imports(id) on delete set null,
  trade_plan_id uuid references public.trade_plans(id) on delete set null,
  source text not null default 'manual' check (source in ('manual','import')),
  external_id text,
  symbol text not null,
  segment text not null check (segment in ('equity-intraday','equity-delivery','futures','options')),
  direction text not null check (direction in ('long','short')),
  entry_at timestamptz not null,
  exit_at timestamptz not null check (exit_at >= entry_at),
  entry_price numeric(18,4) not null check (entry_price > 0),
  exit_price numeric(18,4) not null check (exit_price > 0),
  quantity numeric(18,4) not null check (quantity > 0),
  charges_paise bigint not null default 0 check (charges_paise >= 0),
  gross_pnl_paise bigint not null default 0,
  net_pnl_paise bigint not null default 0,
  setup text,
  planned boolean,
  plan_adherence text not null default 'unknown'
    check (plan_adherence in ('followed','partial','broke','unknown')),
  emotion text,
  notes text,
  mistake_tags text[] not null default '{}',
  risk_amount_paise bigint check (risk_amount_paise is null or risk_amount_paise > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists trades_user_external_id_idx
  on public.trades(user_id, external_id) where external_id is not null;
create index if not exists trades_user_exit_idx on public.trades(user_id, exit_at desc);
create index if not exists trades_user_symbol_idx on public.trades(user_id, symbol);

create table if not exists public.trade_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  trade_id uuid not null references public.trades(id) on delete cascade,
  followed_plan boolean,
  exit_reason text,
  mistake text,
  lesson text,
  rating integer check (rating is null or rating between 1 and 5),
  reviewed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, trade_id)
);

create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  layer text not null check (layer in ('profile','episodic','pattern')),
  memory_key text not null,
  label text not null,
  detail text,
  evidence_trade_ids uuid[] not null default '{}',
  evidence_count integer not null default 0 check (evidence_count >= 0),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, layer, memory_key)
);







create index if not exists imports_user_created_idx on public.imports(user_id, created_at desc);
create index if not exists trade_reviews_user_trade_idx on public.trade_reviews(user_id, trade_id);
create index if not exists memories_user_layer_idx on public.memories(user_id, layer);

create extension if not exists pgcrypto;

create table if not exists public.holdings (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  symbol text not null,
  sector text,
  quantity numeric(18,4) not null check (quantity > 0),
  avg_price numeric(18,4) not null check (avg_price > 0),
  current_price numeric(18,4) check (current_price is null or current_price > 0),
  fund_overlap_pct numeric(6,2) check (fund_overlap_pct is null or fund_overlap_pct between 0 and 100),
  source text not null default 'manual' check (source in ('manual','import')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  title text not null,
  company text not null,
  source text not null,
  published_at date not null,
  origin text not null default 'user' check (origin in ('user','sample')),
  storage_path text,
  text_content text,
  created_at timestamptz not null default now()
);

create table if not exists public.document_chunks (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  document_id uuid not null references public.documents(id) on delete cascade,
  chunk_index integer not null check (chunk_index >= 0),
  chunk_text text not null,
  -- pgvector embedding column can be added when the vector extension is enabled:
  -- alter table public.document_chunks add column embedding vector(1536);
  created_at timestamptz not null default now(),
  unique (document_id, chunk_index)
);

create table if not exists public.capture_drafts (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  kind text not null check (kind in ('plan','journal','contract-note')),
  raw_input text,
  extracted jsonb not null default '{}'::jsonb,
  confirmed jsonb,
  confirmed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.backtest_runs (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  strategy text not null,
  params jsonb not null default '{}'::jsonb,
  data_label text,
  trial_number integer not null check (trial_number > 0),
  in_sample jsonb not null default '{}'::jsonb,
  out_sample jsonb not null default '{}'::jsonb,
  warnings text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists public.scenario_runs (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  input jsonb not null default '{}'::jsonb,
  result jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.alerts (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  symbol text not null,
  kind text not null,
  headline text not null,
  source text not null,
  published_at timestamptz not null default now(),
  materiality_score integer check (materiality_score is null or materiality_score between 0 and 100),
  status text not null default 'unread' check (status in ('unread','read','dismissed')),
  created_at timestamptz not null default now()
);

create table if not exists public.tax_reports (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  financial_year text not null,
  rates jsonb not null default '{}'::jsonb,
  summary jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);











create index if not exists holdings_user_idx on public.holdings(user_id);
create index if not exists documents_user_company_idx on public.documents(user_id, company, published_at desc);
create index if not exists document_chunks_doc_idx on public.document_chunks(document_id, chunk_index);
create index if not exists backtest_runs_user_trial_idx on public.backtest_runs(user_id, trial_number desc);
create index if not exists alerts_user_status_idx on public.alerts(user_id, status, published_at desc);

-- Row Level Security for the optional Neon Data API.
-- Applied only when the Data API auth helper and role exist, so this file
-- also runs cleanly before the Data API is enabled.
do $$
declare
  t text;
  owner_column text;
begin
  if to_regprocedure('auth.user_id()') is null
     or not exists (select 1 from pg_roles where rolname = 'authenticated') then
    raise notice 'Neon Data API auth helper/role not found; skipping RLS policies. Server-side user scoping still applies.';
    return;
  end if;

  foreach t in array array['profiles','risk_rules','trade_plans','agent_runs','agent_steps','audit_logs','consents','imports','trades','trade_reviews','memories','holdings','documents','document_chunks','capture_drafts','backtest_runs','scenario_runs','alerts','tax_reports']
  loop
    owner_column := case when t = 'profiles' then 'id' else 'user_id' end;
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists "%s_select_own" on public.%I', t, t);
    execute format('drop policy if exists "%s_insert_own" on public.%I', t, t);
    execute format('drop policy if exists "%s_update_own" on public.%I', t, t);
    execute format('drop policy if exists "%s_delete_own" on public.%I', t, t);
    execute format(
      'create policy "%s_select_own" on public.%I for select to authenticated using (auth.user_id() = %I)',
      t, t, owner_column);
    execute format(
      'create policy "%s_insert_own" on public.%I for insert to authenticated with check (auth.user_id() = %I)',
      t, t, owner_column);
    execute format(
      'create policy "%s_update_own" on public.%I for update to authenticated using (auth.user_id() = %I) with check (auth.user_id() = %I)',
      t, t, owner_column, owner_column);
    execute format(
      'create policy "%s_delete_own" on public.%I for delete to authenticated using (auth.user_id() = %I)',
      t, t, owner_column);
  end loop;
end $$;
