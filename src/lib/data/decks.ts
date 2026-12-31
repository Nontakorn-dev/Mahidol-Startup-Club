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

/**
 * Preview images are in a private bucket (migration 0031): only pages that may show a deck hand out
 * links to them — signed for an hour, reused for half of that so browsers and the image optimiser
 * can cache them. Before the library is released, or after its emergency off, nobody gets new
 * links, and links already handed out stop working within the hour.
 */
const SIGN_TTL_S = 60 * 60
const REUSE_MS = 30 * 60_000
const signed = new Map<string, { url: string; at: number }>()

export async function previewUrls(paths: (string | null | undefined)[]): Promise<Map<string, string>> {
  const now = Date.now()
  const out = new Map<string, string>()
  const missing: string[] = []
  for (const p of new Set(paths.filter((x): x is string => Boolean(x)))) {
    const hit = signed.get(p)
    if (hit && now - hit.at < REUSE_MS) out.set(p, hit.url)
    else missing.push(p)
  }
  if (missing.length) {
    const { data } = await adminClient().storage.from(PREVIEW_BUCKET).createSignedUrls(missing, SIGN_TTL_S)
    for (const r of data || []) {
      if (!r.path || !r.signedUrl || r.error) continue
      out.set(r.path, r.signedUrl)
      signed.set(r.path, { url: r.signedUrl, at: now })
    }
    if (signed.size > 2_000) for (const [k, v] of signed) if (now - v.at >= REUSE_MS) signed.delete(k)
  }
  return out
}

export function fileSizeLabel(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

/** Shown through the owner's embed (members view it online) rather than a PDF we host. */
export function isEmbedded(d: Pick<PitchDeck, 'file_path' | 'embed_url'>): boolean {
  return !d.file_path && Boolean(d.embed_url)
}
