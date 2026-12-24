-- Birga Safe — AI Situatsion Markaz (Toshkent)
-- Supabase PostgreSQL + Realtime schema for `incidents`

create table if not exists public.incidents (
  id text primary key,
  title text not null,
  category text not null,
  risk_score integer not null default 50 check (risk_score >= 0 and risk_score <= 100),
  severity text not null default 'O''rta',
  agency text not null,
  district text not null,
  mahalla text not null default '',
  description text not null default '',
  status text not null default 'Yangi',
  lat double precision not null,
  lng double precision not null,
  image_url text,
  created_at timestamptz not null default now()
);

-- Index for fast descending feed queries
create index if not exists incidents_created_at_idx
  on public.incidents (created_at desc);

-- Enable Row Level Security (RLS)
alter table public.incidents enable row level security;

-- Hackathon / Demo policies for `anon` role (read, insert, update)
drop policy if exists "Allow anon read incidents" on public.incidents;
create policy "Allow anon read incidents"
  on public.incidents
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Allow anon insert incidents" on public.incidents;
create policy "Allow anon insert incidents"
  on public.incidents
  for insert
  to anon, authenticated
  with check (true);

drop policy if exists "Allow anon update incidents" on public.incidents;
create policy "Allow anon update incidents"
  on public.incidents
  for update
  to anon, authenticated
  using (true)
  with check (true);

-- Enable Supabase Realtime postgres_changes on `incidents`
alter publication supabase_realtime add table public.incidents;

-- Public Gmail subscribers table for 24/7 AI alerts
create table if not exists public.email_subscribers (
  email text primary key,
  active boolean not null default true,
  subscribed_at timestamptz not null default now()
);

alter table public.email_subscribers enable row level security;

drop policy if exists "Allow anon upsert email_subscribers" on public.email_subscribers;
create policy "Allow anon upsert email_subscribers"
  on public.email_subscribers
  for all
  to anon, authenticated
  using (true)
  with check (true);

