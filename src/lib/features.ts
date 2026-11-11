import 'server-only'
import type { Viewer } from '@/lib/auth'

/**
 * Features that ship hidden: until a feature is listed in `LAUNCHED_FEATURES` (comma-separated,
 * e.g. `decks,cards`), only admins see it — everyone else gets a 404 and no links point to it.
 * Launching = add the name to the env var on Vercel and redeploy; no code change.
 *
 *   decks — Pitch Deck library (/decks): preview for everyone, download after sign-in
 *   cards — share cards (profile / team / co-founder images for IG & LINE, and link previews)
 *   redesign — desktop layout of the opportunity cards and the "ใกล้ปิดรับใน 7 วัน" strip
 */
export type Feature = 'decks' | 'cards' | 'redesign'

function launched(): Set<string> {
  return new Set(
    (process.env.LAUNCHED_FEATURES || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  )
}

/** Open to everyone (not just admins). */
export function isLaunched(f: Feature): boolean {
  return launched().has(f)
}

/** Whether this viewer may see the feature: everyone once launched, admins before that. */
export function canSee(f: Feature, viewer: Viewer | null): boolean {
  return isLaunched(f) || viewer?.profile.role === 'admin'
}
