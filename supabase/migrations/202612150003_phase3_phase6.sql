-- StockSense Phase 3–6 — Autopsy, Research, Capture, Lab
-- Run AFTER 202612150002_phase2_journal_memory.sql.
-- Authentication setup is separate; these tables only add storage with RLS.

create extension if not exists pgcrypto;

create table if not exists public.holdings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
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
  user_id uuid not null references auth.users(id) on delete cascade,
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
  user_id uuid not null references auth.users(id) on delete cascade,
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
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('plan','journal','contract-note')),
  raw_input text,
  extracted jsonb not null default '{}'::jsonb,
  confirmed jsonb,
  confirmed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.backtest_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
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
  user_id uuid not null references auth.users(id) on delete cascade,
  input jsonb not null default '{}'::jsonb,
  result jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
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
  user_id uuid not null references auth.users(id) on delete cascade,
  financial_year text not null,
  rates jsonb not null default '{}'::jsonb,
  summary jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.holdings enable row level security;
alter table public.documents enable row level security;
alter table public.document_chunks enable row level security;
alter table public.capture_drafts enable row level security;
alter table public.backtest_runs enable row level security;
alter table public.scenario_runs enable row level security;
alter table public.alerts enable row level security;
alter table public.tax_reports enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array['holdings','documents','document_chunks','capture_drafts',
    'backtest_runs','scenario_runs','alerts','tax_reports']
  loop
    execute format('drop policy if exists "%s_select_own" on public.%I', t, t);
    execute format('drop policy if exists "%s_insert_own" on public.%I', t, t);
    execute format('drop policy if exists "%s_update_own" on public.%I', t, t);
    execute format('drop policy if exists "%s_delete_own" on public.%I', t, t);
  end loop;
end $$;

create policy "holdings_select_own" on public.holdings for select using (auth.uid() = user_id);
create policy "holdings_insert_own" on public.holdings for insert with check (auth.uid() = user_id);
create policy "holdings_update_own" on public.holdings for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "holdings_delete_own" on public.holdings for delete using (auth.uid() = user_id);

create policy "documents_select_own" on public.documents for select using (auth.uid() = user_id);
create policy "documents_insert_own" on public.documents for insert with check (auth.uid() = user_id);
create policy "documents_update_own" on public.documents for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "documents_delete_own" on public.documents for delete using (auth.uid() = user_id);

create policy "document_chunks_select_own" on public.document_chunks for select using (auth.uid() = user_id);
create policy "document_chunks_insert_own" on public.document_chunks for insert with check (auth.uid() = user_id);
create policy "document_chunks_update_own" on public.document_chunks for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "document_chunks_delete_own" on public.document_chunks for delete using (auth.uid() = user_id);

create policy "capture_drafts_select_own" on public.capture_drafts for select using (auth.uid() = user_id);
create policy "capture_drafts_insert_own" on public.capture_drafts for insert with check (auth.uid() = user_id);
create policy "capture_drafts_update_own" on public.capture_drafts for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "capture_drafts_delete_own" on public.capture_drafts for delete using (auth.uid() = user_id);

create policy "backtest_runs_select_own" on public.backtest_runs for select using (auth.uid() = user_id);
create policy "backtest_runs_insert_own" on public.backtest_runs for insert with check (auth.uid() = user_id);
create policy "backtest_runs_update_own" on public.backtest_runs for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "backtest_runs_delete_own" on public.backtest_runs for delete using (auth.uid() = user_id);

create policy "scenario_runs_select_own" on public.scenario_runs for select using (auth.uid() = user_id);
create policy "scenario_runs_insert_own" on public.scenario_runs for insert with check (auth.uid() = user_id);
create policy "scenario_runs_update_own" on public.scenario_runs for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "scenario_runs_delete_own" on public.scenario_runs for delete using (auth.uid() = user_id);

create policy "alerts_select_own" on public.alerts for select using (auth.uid() = user_id);
create policy "alerts_insert_own" on public.alerts for insert with check (auth.uid() = user_id);
create policy "alerts_update_own" on public.alerts for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "alerts_delete_own" on public.alerts for delete using (auth.uid() = user_id);

create policy "tax_reports_select_own" on public.tax_reports for select using (auth.uid() = user_id);
create policy "tax_reports_insert_own" on public.tax_reports for insert with check (auth.uid() = user_id);
create policy "tax_reports_update_own" on public.tax_reports for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "tax_reports_delete_own" on public.tax_reports for delete using (auth.uid() = user_id);

create index if not exists holdings_user_idx on public.holdings(user_id);
create index if not exists documents_user_company_idx on public.documents(user_id, company, published_at desc);
create index if not exists document_chunks_doc_idx on public.document_chunks(document_id, chunk_index);
create index if not exists backtest_runs_user_trial_idx on public.backtest_runs(user_id, trial_number desc);
create index if not exists alerts_user_status_idx on public.alerts(user_id, status, published_at desc);
