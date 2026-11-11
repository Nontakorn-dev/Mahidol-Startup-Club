-- Decks shown through the owner's official embed (e.g. Pitch) instead of a PDF we host: the owner
-- keeps the file and controls availability; members open the full deck in the embedded viewer.
alter table public.pitch_decks alter column file_path drop not null;
alter table public.pitch_decks add column if not exists embed_url text
  check (embed_url ~ '^https://pitch\.com/embed/[a-f0-9-]{36}$' and char_length(embed_url) <= 300);
alter table public.pitch_decks drop constraint if exists pitch_decks_has_content;
alter table public.pitch_decks add constraint pitch_decks_has_content check (file_path is not null or embed_url is not null);
