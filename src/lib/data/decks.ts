import 'server-only'
import { unstable_cache } from 'next/cache'
import { adminClient } from '@/lib/supabase/admin'
import type { PitchDeck } from '@/lib/types'
import { DECK_FREE_PAGES } from '@/lib/constants'

export const DECKS_TAG = 'decks'
export const DECK_BUCKET = 'decks'
export const PREVIEW_BUCKET = 'deck-previews'
/** How many pages anyone can see before signing in. */
export const FREE_PAGES = DECK_FREE_PAGES

/** Published decks — featured first, then newest. Cached 60 s (tag `decks`). */
export const listPublishedDecks = unstable_cache(
  async (): Promise<PitchDeck[]> => {
    const { data } = await adminClient()
      .from('pitch_decks')
      .select('*')
      .eq('status', 'published')
      .order('featured', { ascending: false })
      .order('published_at', { ascending: false })
      .limit(300)
    return (data || []) as PitchDeck[]
  },
  ['published-decks'],
  { revalidate: 60, tags: [DECKS_TAG] },
)

export async function getDeckBySlug(slug: string, includeDraft = false): Promise<PitchDeck | null> {
  if (!includeDraft) return (await listPublishedDecks()).find((d) => d.slug === slug) ?? null
  const { data } = await adminClient().from('pitch_decks').select('*').eq('slug', slug).maybeSingle()
  return (data as PitchDeck) || null
}

export function previewUrl(path: string): string {
  return adminClient().storage.from(PREVIEW_BUCKET).getPublicUrl(path).data.publicUrl
}

export function fileSizeLabel(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

/** Shown through the owner's embed (members view it online) rather than a PDF we host. */
export function isEmbedded(d: Pick<PitchDeck, 'file_path' | 'embed_url'>): boolean {
  return !d.file_path && Boolean(d.embed_url)
}
