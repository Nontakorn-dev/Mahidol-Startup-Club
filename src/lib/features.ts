import 'server-only'
import { cache } from 'react'
import type { Viewer } from '@/lib/auth'
import { adminClient } from '@/lib/supabase/admin'
import {
  ADMIN_SEES_EARLY,
  RELEASE_COLUMNS,
  cachedReleases,
  forgetCachedReleases,
  openTo,
  releaseNow,
  releaseState,
  visibleTo,
  type FeatureKey,
  type ReleaseRow,
  type ReleaseState,
} from '@/lib/release-logic'

/**
 * Feature release control. Every new feature ships hidden — even when deployed — until an admin
 * switches it on in /admin/releases, and never before its earliest launch moment fixed in code
 * (EARLIEST_LAUNCH, Asia/Bangkok). Before that only admins can open it (canOpen); everyone else gets a
 * 404, no menu/button/banner/link, nothing in the sitemap, no social preview. Switching it off hides
 * it again within seconds (see getReleases).
 * Rules: src/lib/release-logic.ts · table: feature_releases (migration 0030).
 *
 * LAUNCHED_FEATURES (env, comma-separated) still forces a feature open — legacy only; it cannot open
 * a feature before its earliest launch moment, and switching the feature off overrides it too.
 */
export type Feature = FeatureKey

export type FeatureInfo = {
  key: Feature
  label: string
  /** What people get, in one line (admin page). */
  description: string
  /** Where to look at it. */
  href: string
  /** Its name in an admin's account menu until the launch (features with pages of their own). */
  menu?: string
  /** Kept in code but without a switch in /admin/releases. */
  parked?: boolean
}

export const FEATURES: FeatureInfo[] = [
  {
    key: 'fortune',
    label: 'เซียมซีหาคู่หู',
    description: 'ตอบคำถาม 9 ข้อ แล้วเขย่าหาคู่หู มีแถบใต้ปุ่มหน้าแรก และ pop-up ชวนเล่นตอนเข้าเว็บ',
    href: '/fortune',
    menu: 'เซียมซีหาคู่หู',
  },
  {
    key: 'decks',
    label: 'คลัง Pitch Deck',
    description: 'หน้ารวมเด็คตัวอย่าง มีเมนู Pitch Deck ด้านบน สมาชิกดาวน์โหลดได้',
    href: '/decks',
    menu: 'คลัง Pitch Deck',
  },
  {
    key: 'cards',
    label: 'การ์ดแชร์',
    description: 'ปุ่มทำการ์ดโปรไฟล์ ทีม และประกาศหาทีม สำหรับแชร์ลง IG หรือ LINE',
    href: '/teams',
  },
  {
    key: 'redesign',
    label: 'การ์ดงานแข่งแบบใหม่บนคอมพิวเตอร์',
    description: 'หน้างานแข่ง & ทุนจัดการ์ดแบบใหม่ และมีแถบงานที่ปิดรับใน 7 วัน',
    href: '/opportunities',
  },
  // Not on the switch page (site owner's decision, 29 Dec 2026): the campaign page and the public
  // weekly page stay closed. The weekly slides are made in /admin/weekly, which needs no release.
  { key: 'campaign', label: 'หน้าแคมเปญ START 2027', description: '', href: '/start-something', parked: true },
  { key: 'weekly', label: 'หน้า MSC Weekly', description: '', href: '/weekly', parked: true },
]

export const FEATURE_KEYS = FEATURES.map((f) => f.key)

function envForced(): Set<string> {
  return new Set(
    (process.env.LAUNCHED_FEATURES || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  )
}

/**
 * Release rows come from one memo per server process (cachedReleases in release-logic, shared with
 * the proxy and every route handler): read at most every RELEASE_TTL_MS and never served stale. The
 * admin actions clear it, so a change shows at once on the instance that made it and within
 * RELEASE_TTL_MS everywhere else — the same for a change made straight in the database. A failed
 * read keeps the last good rows for up to a minute, then hides every DB-managed feature.
 */
async function readReleases(): Promise<ReleaseRow[] | null> {
  const { data, error } = await adminClient()
    .from('feature_releases')
    .select(RELEASE_COLUMNS)
    .abortSignal(AbortSignal.timeout(3_000))
  if (error) return null
  return (data || []) as ReleaseRow[]
}

/** Forget the cached rows (after an admin change) — the next request reads the table again. */
export function forgetReleases(): void {
  forgetCachedReleases()
}

/** Release rows for this request (null = could not read → every DB-managed feature stays hidden). */
export const getReleases = cache(async (): Promise<ReleaseRow[] | null> => {
  try {
    return await cachedReleases(readReleases)
  } catch {
    return null
  }
})

export async function featureState(f: Feature, now = releaseNow()): Promise<ReleaseState> {
  const rows = await getReleases()
  return releaseState(f, rows?.find((r) => r.key === f), envForced().has(f), now)
}

/** LAUNCHED_FEATURES as a set (for the admin page). */
export function envLaunched(): Set<string> {
  return envForced()
}

/** Open to everyone (not just admins). Use for anything shared or indexed: sitemap, og:image, CDN cache. */
export async function isLaunched(f: Feature): Promise<boolean> {
  return (await featureState(f)) === 'live'
}

const roleOf = (viewer: Viewer | null) => (viewer?.profile.role === 'admin' ? 'admin' : viewer ? 'user' : 'guest')

/** Whether the feature shows on the shared pages for this viewer: everyone once live, before that admins if it is one they see early. */
export async function canSee(f: Feature, viewer: Viewer | null): Promise<boolean> {
  return visibleTo(await featureState(f), roleOf(viewer), ADMIN_SEES_EARLY.includes(f))
}

/**
 * Whether this viewer may open the feature's own pages and files. Admins may before the launch, without
 * the shared pages changing for them (that is what canSee decides).
 */
export async function canOpen(f: Feature, viewer: Viewer | null): Promise<boolean> {
  return openTo(await featureState(f), roleOf(viewer))
}

/** Features not public yet that this admin can open — links in their account menu. */
export async function upcomingFor(viewer: Viewer | null): Promise<{ href: string; label: string }[]> {
  if (viewer?.profile.role !== 'admin') return []
  const out: { href: string; label: string }[] = []
  for (const f of FEATURES) if (f.menu && !(await isLaunched(f.key))) out.push({ href: f.href, label: f.menu })
  return out
}

/** Several at once: { cards: true, fortune: false, … } for this viewer. */
export async function visibleFeatures(viewer: Viewer | null): Promise<Record<Feature, boolean>> {
  const entries = await Promise.all(FEATURE_KEYS.map(async (k) => [k, await canSee(k, viewer)] as const))
  return Object.fromEntries(entries) as Record<Feature, boolean>
}

/** Metadata for pages of a hidden feature: the same plain 404 title as any missing page. */
export const HIDDEN_METADATA = { title: 'ไม่พบหน้านี้', robots: { index: false, follow: false } } as const
