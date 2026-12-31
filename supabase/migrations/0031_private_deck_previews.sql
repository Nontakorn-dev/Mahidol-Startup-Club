-- START SOMETHING. 2027 — Pitch Deck preview images go private.
-- Until now `deck-previews` was a public bucket: anyone holding an image link could open it, even
-- before the library is released (feature `decks`, 5 Jan 2027) or after its emergency off. From
-- here on the site hands out signed links (1 hour) only on pages that may show the deck
-- (src/lib/data/decks.ts → previewUrls). Existing files stay where they are; no data changes.
update storage.buckets set public = false where id = 'deck-previews';
