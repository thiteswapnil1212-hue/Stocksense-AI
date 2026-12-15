-- StockSense Phase 2 — Journal + Persistent Memory
-- Run AFTER 202612150001_phase0_phase1.sql in Supabase SQL Editor.
-- Authentication setup is intentionally separate; this migration only adds tables.
-- Money columns use paise (integer) where stored as *_paise.

create extension if not exists pgcrypto;

create table if not exists public.imports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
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
  user_id uuid not null references auth.users(id) on delete cascade,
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
  user_id uuid not null references auth.users(id) on delete cascade,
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
  user_id uuid not null references auth.users(id) on delete cascade,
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

alter table public.imports enable row level security;
alter table public.trades enable row level security;
alter table public.trade_reviews enable row level security;
alter table public.memories enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array['imports','trades','trade_reviews','memories']
  loop
    execute format('drop policy if exists "%s_select_own" on public.%I', t, t);
    execute format('drop policy if exists "%s_insert_own" on public.%I', t, t);
    execute format('drop policy if exists "%s_update_own" on public.%I', t, t);
    execute format('drop policy if exists "%s_delete_own" on public.%I', t, t);
  end loop;
end $$;

create policy "imports_select_own" on public.imports for select using (auth.uid() = user_id);
create policy "imports_insert_own" on public.imports for insert with check (auth.uid() = user_id);
create policy "imports_update_own" on public.imports for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "imports_delete_own" on public.imports for delete using (auth.uid() = user_id);

create policy "trades_select_own" on public.trades for select using (auth.uid() = user_id);
create policy "trades_insert_own" on public.trades for insert with check (auth.uid() = user_id);
create policy "trades_update_own" on public.trades for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "trades_delete_own" on public.trades for delete using (auth.uid() = user_id);

create policy "trade_reviews_select_own" on public.trade_reviews for select using (auth.uid() = user_id);
create policy "trade_reviews_insert_own" on public.trade_reviews for insert with check (auth.uid() = user_id);
create policy "trade_reviews_update_own" on public.trade_reviews for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "trade_reviews_delete_own" on public.trade_reviews for delete using (auth.uid() = user_id);

create policy "memories_select_own" on public.memories for select using (auth.uid() = user_id);
create policy "memories_insert_own" on public.memories for insert with check (auth.uid() = user_id);
create policy "memories_update_own" on public.memories for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "memories_delete_own" on public.memories for delete using (auth.uid() = user_id);

create index if not exists imports_user_created_idx on public.imports(user_id, created_at desc);
create index if not exists trade_reviews_user_trade_idx on public.trade_reviews(user_id, trade_id);
create index if not exists memories_user_layer_idx on public.memories(user_id, layer);
