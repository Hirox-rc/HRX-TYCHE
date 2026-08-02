-- Killzone Trading Tracker — Supabase schema
-- Run this once in your Supabase project's SQL Editor (Dashboard > SQL Editor > New query > Run).
-- Safe to re-run: uses `create table if not exists` throughout.

create extension if not exists "uuid-ossp";

-- ============================================================================
-- TRADES  (replaces Trade Log + 8 monthly Log sheets — one table, filter by date)
-- ============================================================================
create table if not exists trades (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users not null default auth.uid(),

  trade_date date not null,
  trade_time text,
  session text,
  direction text check (direction in ('Long','Short')),
  prime_window boolean not null default false,
  pair text,
  daily_bias text check (daily_bias in ('Bullish','Bearish','Neutral')),
  setup_type text,

  wallet numeric,                    -- computed: this trade's starting balance (cascade or override)
  wallet_override numeric,           -- set only when manually resetting the balance (e.g. deposit/withdrawal)
  risk_pct numeric,
  margin numeric,
  margin_mode text not null default 'margin' check (margin_mode in ('risk_pct','margin')),

  entry_price numeric,
  stop_loss numeric,
  tp1_price numeric,
  tp2_price numeric,
  exit_price numeric,

  l_cal numeric,
  lev numeric,
  rr numeric,

  tp1_profit numeric,
  tp2_profit numeric,
  result text check (result in ('W','L','BE')),
  fee numeric default 0,

  gross_pnl numeric,
  net_pnl numeric,
  pnl_pct numeric,
  booked_tps numeric,
  next_wallet numeric,

  notes text,
  tv_link text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists trades_user_date_idx on trades (user_id, trade_date, created_at);

-- ============================================================================
-- DAILY CHECKLIST  (1D/4H/1H gate — drives Trade Gate lookups on `trades`)
-- ============================================================================
create table if not exists daily_checklist (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users not null default auth.uid(),

  check_date date not null,
  pair text not null,
  session text,
  trade_bias text,

  d1_bias text,
  d1_candle_type text,
  d1_liquidity_taken text,
  d1_notes text,

  h4_trend text,
  h4_structure text,
  h4_elliott_wave text,
  h4_candle_pattern text,
  h4_liquidity text,
  h4_location text,
  h4_green text check (h4_green in ('GREEN','WAIT','RED')),

  h1_liquidity_state text,
  h1_next_move text,
  h1_elliott_wave text,
  h1_entry_trigger text,
  h1_green text check (h1_green in ('GREEN','WAIT','RED')),

  risk_allowed_pct numeric,
  trade_plan text,
  review_notes text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  unique (user_id, check_date, pair)
);

create index if not exists checklist_user_date_idx on daily_checklist (user_id, check_date, pair);

-- ============================================================================
-- HEATMAP SIGNALS  (replaces Session Heatmap + 8 monthly heatmaps — normalized)
-- value: 1 = signal fired, -1 = signal fired then SL hit, 0 = checked/no signal
-- ============================================================================
create table if not exists heatmap_signals (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users not null default auth.uid(),
  signal_date date not null,
  hour_slot smallint not null check (hour_slot between 0 and 23),
  value smallint check (value in (1, -1, 0)),
  created_at timestamptz not null default now(),
  unique (user_id, signal_date, hour_slot)
);

create index if not exists heatmap_user_date_idx on heatmap_signals (user_id, signal_date);

-- ============================================================================
-- SESSION / KILLZONE DEFINITIONS  (editable hour ranges — Settings page)
-- ============================================================================
create table if not exists session_definitions (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users not null default auth.uid(),
  name text not null,
  kind text not null check (kind in ('session','killzone')),
  start_hour smallint not null check (start_hour between 0 and 23),
  end_hour smallint not null check (end_hour between 0 and 23),
  color text not null default 'gold',
  sort_order int not null default 0,
  unique (user_id, name)
);

-- ============================================================================
-- WEEKLY NOTES  (the one editable field on Weekly Review — everything else is derived)
-- ============================================================================
create table if not exists weekly_notes (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users not null default auth.uid(),
  week_start date not null,
  key_lesson text,
  unique (user_id, week_start)
);

-- ============================================================================
-- MONTHLY REFLECTIONS  (bottom-of-sheet free text on Weekly Review, per month)
-- ============================================================================
create table if not exists monthly_reflections (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users not null default auth.uid(),
  year int not null,
  month int not null check (month between 1 and 12),
  best_trade text,
  worst_mistake text,
  rule_broken text,
  what_ill_improve text,
  unique (user_id, year, month)
);

-- ============================================================================
-- SETTINGS LISTS  (Pro Settings validation/dropdown lists)
-- ============================================================================
create table if not exists settings_lists (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users not null default auth.uid(),
  list_key text not null,
  value text not null,
  sort_order int not null default 0,
  unique (user_id, list_key, value)
);

-- ============================================================================
-- ROW LEVEL SECURITY — every table is private to its owner
-- ============================================================================
alter table trades enable row level security;
alter table daily_checklist enable row level security;
alter table heatmap_signals enable row level security;
alter table session_definitions enable row level security;
alter table weekly_notes enable row level security;
alter table monthly_reflections enable row level security;
alter table settings_lists enable row level security;

do $$
declare
  t text;
begin
  for t in select unnest(array[
    'trades','daily_checklist','heatmap_signals','session_definitions',
    'weekly_notes','monthly_reflections','settings_lists'
  ])
  loop
    execute format('drop policy if exists "select_own" on %I', t);
    execute format('create policy "select_own" on %I for select using (auth.uid() = user_id)', t);
    execute format('drop policy if exists "insert_own" on %I', t);
    execute format('create policy "insert_own" on %I for insert with check (auth.uid() = user_id)', t);
    execute format('drop policy if exists "update_own" on %I', t);
    execute format('create policy "update_own" on %I for update using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);
    execute format('drop policy if exists "delete_own" on %I', t);
    execute format('create policy "delete_own" on %I for delete using (auth.uid() = user_id)', t);
  end loop;
end $$;

-- ============================================================================
-- updated_at triggers
-- ============================================================================
create or replace function set_updated_at() returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trades_updated_at on trades;
create trigger trades_updated_at before update on trades
  for each row execute function set_updated_at();

drop trigger if exists checklist_updated_at on daily_checklist;
create trigger checklist_updated_at before update on daily_checklist
  for each row execute function set_updated_at();

-- ============================================================================
-- Seed defaults for a brand new user — call this once after first login
-- (the app does this automatically on first sign-in; see src/lib/bootstrap.ts)
-- ============================================================================
