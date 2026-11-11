-- Pitch Deck library (/decks): anyone can preview the first pages, signing in unlocks the PDF.
-- Server-only access like every other table (service role after an auth check; RLS denies the rest).

create table if not exists public.pitch_decks (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9ก-๙-]{1,80}$'),
  title text not null check (char_length(title) between 1 and 120),
  company text not null check (char_length(company) between 1 and 80),
  summary text check (char_length(summary) <= 300),
  -- What to learn from it ("จุดเด่นที่ควรดู"), one point per line
  lessons text check (char_length(lessons) <= 3000),
  industry text check (char_length(industry) <= 40),
  stage text check (char_length(stage) <= 40),
  -- e.g. "ระดมทุน Seed $600K"
  raised text check (char_length(raised) <= 60),
  year int check (year between 1990 and 2100),
  source_name text check (char_length(source_name) <= 80),
  source_url text check (source_url ~ '^https?://' and char_length(source_url) <= 500),
  -- private bucket `decks`
  file_path text not null,
  file_size bigint not null default 0,
  page_count int not null default 0 check (page_count >= 0),
  -- public bucket `deck-previews`: the first pages shown to everyone + one blurred teaser page
  preview_paths text[] not null default '{}',
  teaser_path text,
  status text not null default 'draft' check (status in ('draft', 'published')),
  featured boolean not null default false,
  download_count int not null default 0,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz
);
create index if not exists pitch_decks_status_idx on public.pitch_decks (status, featured desc, published_at desc);
create trigger pitch_decks_touch before update on public.pitch_decks for each row execute function public.touch_updated_at();
alter table public.pitch_decks enable row level security;

-- Who downloaded what (one row per member per deck) — shows which decks bring sign-ups.
create table if not exists public.deck_downloads (
  deck_id uuid not null references public.pitch_decks (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  times int not null default 1,
  primary key (deck_id, user_id)
);
create index if not exists deck_downloads_user_idx on public.deck_downloads (user_id);
alter table public.deck_downloads enable row level security;

-- Records a download and bumps the deck's counter (distinct members) in one call.
create or replace function public.record_deck_download(p_deck uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare inserted boolean;
begin
  insert into public.deck_downloads (deck_id, user_id) values (p_deck, p_user)
  on conflict (deck_id, user_id) do update set last_at = now(), times = public.deck_downloads.times + 1
  returning (xmax = 0) into inserted;
  if inserted then
    update public.pitch_decks set download_count = download_count + 1 where id = p_deck;
  end if;
end;
$$;
revoke execute on function public.record_deck_download(uuid, uuid) from public, anon, authenticated;
grant execute on function public.record_deck_download(uuid, uuid) to service_role;

-- Storage: PDFs are private (signed URLs after sign-in); preview images are public.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('decks', 'decks', false, 52428800, array['application/pdf']),
  ('deck-previews', 'deck-previews', true, 3145728, array['image/jpeg', 'image/webp', 'image/png'])
on conflict (id) do nothing;
