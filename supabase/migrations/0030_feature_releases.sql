-- START SOMETHING. 2027 — feature release control, My 2027 Goal, campaign counters.
-- Server-only like every other table (service role after an auth check; RLS denies the rest).

-- 1) Release control (/admin/releases). Every feature is HIDDEN until an admin approves it:
--    public = approved and launch_at <= now() and not killed. The kill switch wins over everything.
create table if not exists public.feature_releases (
  key text primary key check (key ~ '^[a-z0-9_]{1,40}$'),
  launch_at timestamptz,
  approved boolean not null default false,
  approved_by uuid references public.profiles (id) on delete set null,
  approved_at timestamptz,
  killed boolean not null default false,
  killed_by uuid references public.profiles (id) on delete set null,
  killed_at timestamptz,
  note text check (char_length(note) <= 300),
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.feature_releases enable row level security;

-- Campaign defaults (Asia/Bangkok). approved = false → nothing opens until an admin approves.
insert into public.feature_releases (key, launch_at) values
  ('campaign', '2027-01-01 00:00:00+07'),
  ('cards',    '2027-01-01 00:00:00+07'),
  ('fortune',  '2027-01-02 00:00:00+07'),
  ('decks',    '2027-01-05 00:00:00+07'),
  ('weekly',   '2027-01-11 00:00:00+07'),
  ('redesign', null)
on conflict (key) do nothing;

-- 2) My 2027 Goal — one line on the member's public profile and their 2027 share card.
alter table public.profiles add column if not exists goal_2027 text check (char_length(goal_2027) <= 80);

-- 3) Campaign KPIs: anonymous daily counters (no user ids) — fortune draws, cards made, shares.
create table if not exists public.campaign_metrics (
  day date not null default ((now() at time zone 'Asia/Bangkok')::date),
  metric text not null check (metric ~ '^[a-z0-9_.:-]{1,60}$'),
  count int not null default 0,
  primary key (day, metric)
);
alter table public.campaign_metrics enable row level security;

create or replace function public.bump_campaign_metric(p_metric text, p_by int default 1) returns void
language sql security definer set search_path = '' as $$
  insert into public.campaign_metrics (metric, count) values (p_metric, greatest(1, least(p_by, 100)))
  on conflict (day, metric) do update set count = public.campaign_metrics.count + excluded.count;
$$;
revoke execute on function public.bump_campaign_metric(text, int) from public, anon, authenticated;
grant execute on function public.bump_campaign_metric(text, int) to service_role;
