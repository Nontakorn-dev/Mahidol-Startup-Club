/**
 * What this browser remembers about เซียมซี: when the visitor was last on the site, and whether they have finished a
 * game. Two marks in localStorage and nothing else: the answers are never kept. Browser only.
 */

/** Away for longer than this and coming back is a new visit. */
export const VISIT_MS = 30 * 60_000
const SEEN = 'msc_visit'
const PLAYED = 'msc_fortune_played'

// Used instead when storage is blocked: lasts until the page is reloaded.
const memory = new Map<string, string>()

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return memory.get(key) ?? null
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    memory.set(key, value)
  }
}

/** Note that the visitor is here now (or is leaving now). */
export const markSeen = () => write(SEEN, String(Date.now()))

/** The visitor has just arrived: true for the first time, or after more than VISIT_MS away. */
export function arriveAsNewVisit(): boolean {
  const last = Number(read(SEEN)) || 0
  markSeen()
  return Date.now() - last > VISIT_MS
}

export const markFortunePlayed = () => write(PLAYED, '1')
export const hasPlayedFortune = () => read(PLAYED) !== null
