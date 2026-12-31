// Pure release rules (no I/O) — shared by src/lib/features.ts, src/proxy.ts and the unit tests in scripts/test.
//
// Fortune follows the admin switch alone, including rows with a legacy launch date.
// Other features follow the calendar and approval or the legacy env override.
// A kill always wins. Admins may still preview hidden pages.

export type FeatureKey = 'campaign' | 'cards' | 'fortune' | 'decks' | 'weekly' | 'redesign'

export type ReleaseRow = {
  key: string
  launch_at: string | null
  approved: boolean
  killed: boolean
  approved_at?: string | null
  killed_at?: string | null
  updated_at?: string | null
  note?: string | null
}

export type ReleaseState = 'hidden' | 'scheduled' | 'live' | 'killed'

/**
 * The campaign calendar, enforced on the server: the earliest moment each feature may open to the
 * public. A later launch time can be scheduled in /admin/releases; an earlier one cannot (moving a
 * launch earlier needs a code change and a deploy, on purpose). Admins can still open the pages.
 */
export const EARLIEST_LAUNCH: Partial<Record<FeatureKey, string>> = {
  campaign: '2027-01-01T00:00:00+07:00',
  // Opened ahead of the 1 Jan campaign post (site owner's decision, 29 Dec 2026).
  cards: '2026-12-29T00:00:00+07:00',
  decks: '2027-01-05T00:00:00+07:00',
  weekly: '2027-01-11T00:00:00+07:00',
}

export function isManualRelease(key: string): boolean {
  return key === 'fortune'
}

/** Earliest public moment of a feature in ms (null = no floor). */
export function earliestLaunch(key: string): number | null {
  const iso = EARLIEST_LAUNCH[key as FeatureKey]
  return iso ? Date.parse(iso) : null
}

/** Whether the moment `at` (ms) is before the feature's earliest launch moment. */
export function beforeEarliest(key: string, at: number): boolean {
  const floor = earliestLaunch(key)
  return floor !== null && at < floor
}

/**
 * The clock the release rules run on: the real time. For local end-to-end tests of the launch days
 * only, MSC_TEST_NOW (ISO) moves it — honoured solely when the app talks to a Supabase on this
 * machine (127.0.0.1 / localhost), so it can never move production's clock.
 */
export function releaseNow(env: Record<string, string | undefined> = process.env): number {
  const fake = env.MSC_TEST_NOW
  if (fake) {
    try {
      const host = new URL(env.NEXT_PUBLIC_SUPABASE_URL || '').hostname
      const ms = Date.parse(fake)
      if ((host === '127.0.0.1' || host === 'localhost') && !Number.isNaN(ms)) return ms
    } catch {
      /* not a local stack → real clock */
    }
  }
  return Date.now()
}

export function releaseState(key: string, row: ReleaseRow | undefined | null, envForced: boolean, now: number): ReleaseState {
  if (row?.killed) return 'killed'
  if (isManualRelease(key)) return row?.approved ? 'live' : 'hidden'
  const floor = earliestLaunch(key) ?? -Infinity
  if (envForced) return now >= floor ? 'live' : 'scheduled'
  if (!row || !row.approved || !row.launch_at) return 'hidden'
  const at = Date.parse(row.launch_at)
  if (Number.isNaN(at)) return 'hidden'
  return Math.max(at, floor) <= now ? 'live' : 'scheduled'
}

/** When an approved feature actually opens: its launch time, or the earliest launch moment if later. */
export function effectiveLaunch(key: string, launchAt: string | null | undefined): number | null {
  if (isManualRelease(key)) return null
  const at = launchAt ? Date.parse(launchAt) : NaN
  if (Number.isNaN(at)) return null
  return Math.max(at, earliestLaunch(key) ?? -Infinity)
}

export function isLive(state: ReleaseState): boolean {
  return state === 'live'
}

/**
 * Admins see the shared pages (home, menu, งานแข่ง …) as every user does. These features are the
 * exception: before their launch they already show to admins, in the place they will have.
 */
export const ADMIN_SEES_EARLY: readonly FeatureKey[] = ['fortune']

/** Who may see a feature right now. */
export function visibleTo(state: ReleaseState, role: 'guest' | 'user' | 'admin', preview: boolean): boolean {
  if (isLive(state)) return true
  return role === 'admin' && preview
}

/** Who may open a feature's own pages: admins also before the launch. */
export function openTo(state: ReleaseState, role: 'guest' | 'user' | 'admin'): boolean {
  return isLive(state) || role === 'admin'
}

/**
 * What the on/off switch in /admin/releases writes. On: only calendar features keep a future date (it opens by
 * itself then), otherwise it opens now — in both cases never before EARLIEST_LAUNCH, which
 * releaseState enforces. Off beats everything, the env override too.
 */
export function switchPatch(key: FeatureKey, on: boolean, launchAt: string | null | undefined, now: number): { launch_at?: string; approved: boolean; killed: boolean } {
  if (!on) return { approved: false, killed: true }
  const at = isManualRelease(key) || !launchAt ? now : Date.parse(launchAt)
  return { launch_at: new Date(at > now ? at : now).toISOString(), approved: true, killed: false }
}

/** "2027-01-01T00:00" (datetime-local in Asia/Bangkok) → ISO with +07:00, or null when invalid. */
export function bangkokLocalToIso(local: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local.trim())
  if (!m) return null
  const [, y, mo, d, h, mi] = m.map(Number)
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59) return null
  const ms = Date.UTC(y, mo - 1, d, h - 7, mi)
  const back = new Date(ms + 7 * 3_600_000)
  if (back.getUTCDate() !== d || back.getUTCMonth() !== mo - 1) return null
  return new Date(ms).toISOString()
}

/** ISO → "2027-01-01T00:00" in Asia/Bangkok, for a datetime-local input. */
export function isoToBangkokLocal(iso: string | null | undefined): string {
  if (!iso) return ''
  const t = Date.parse(iso)
  if (Number.isNaN(t)) return ''
  return new Date(t + 7 * 3_600_000).toISOString().slice(0, 16)
}

/**
 * Pages that exist only for one feature. Proxy answers a real 404 for these to visitors without a
 * session while the feature is not live (the page itself would stream a 200 "not found" page).
 */
const GATED_PAGES: [RegExp, FeatureKey][] = [
  [/^\/start-something\/?$/, 'campaign'],
  [/^\/fortune(\/[^/]+)?\/?$/, 'fortune'],
  [/^\/weekly\/?$/, 'weekly'],
  [/^\/decks(\/.*)?$/, 'decks'],
]

export function gatedFeature(pathname: string): FeatureKey | null {
  for (const [re, f] of GATED_PAGES) if (re.test(pathname)) return f
  return null
}

/** Columns every reader of the release table selects (the proxy and the app share one memo). */
export const RELEASE_COLUMNS = 'key, launch_at, approved, killed, approved_at, killed_at, updated_at, note'
export const RELEASE_TTL_MS = 3_000
const STALE_OK_MS = 60_000

type ReleaseStore = {
  memo: { at: number; rows: ReleaseRow[] } | null
  inflight: Promise<ReleaseRow[] | null> | null
  failedAt: number
  gen: number
}
const STORE = Symbol.for('msc.feature-releases')

/**
 * One memo per server process, kept on globalThis: Next.js loads this module separately for the
 * proxy, the pages and the route handlers, and a memo per copy would let an API answer from rows
 * that an admin action had already thrown away.
 */
export function releaseStore(): ReleaseStore {
  const g = globalThis as unknown as Record<symbol, ReleaseStore | undefined>
  return (g[STORE] ??= { memo: null, inflight: null, failedAt: 0, gen: 0 })
}

/**
 * Release rows, read at most every RELEASE_TTL_MS and never served stale: once the memo is older
 * than that, the next caller waits for a fresh read (callers at the same moment share it). A failed
 * read is not retried for RELEASE_TTL_MS; meanwhile the last good rows are used for up to a minute,
 * after that null (every DB-managed feature hidden).
 */
export async function cachedReleases(read: () => Promise<ReleaseRow[] | null>, clock: () => number = Date.now): Promise<ReleaseRow[] | null> {
  const s = releaseStore()
  const lastGood = () => (s.memo && clock() - s.memo.at < STALE_OK_MS ? s.memo.rows : null)
  if (s.memo && clock() - s.memo.at < RELEASE_TTL_MS) return s.memo.rows
  if (!s.inflight && clock() - s.failedAt < RELEASE_TTL_MS) return lastGood()
  if (!s.inflight) {
    const gen = s.gen
    const p: Promise<ReleaseRow[] | null> = read()
      .catch(() => null)
      .then((rows) => {
        if (gen === s.gen) {
          if (rows) s.memo = { at: clock(), rows }
          else s.failedAt = clock()
        }
        return rows
      })
      .finally(() => {
        if (s.inflight === p) s.inflight = null
      })
    s.inflight = p
  }
  const rows = await s.inflight
  return rows ?? lastGood()
}

/** A manual switch must never reuse a previous request's state, even during a DB outage. */
export async function releasesFor(key: FeatureKey, read: () => Promise<ReleaseRow[] | null>): Promise<ReleaseRow[] | null> {
  try {
    return isManualRelease(key) ? await read() : await cachedReleases(read)
  } catch {
    return null
  }
}

/** Throw the memo away (after an admin change): the next caller anywhere in this process reads again. */
export function forgetCachedReleases(): void {
  const s = releaseStore()
  s.gen++
  s.memo = null
  s.inflight = null
  s.failedAt = 0
}
