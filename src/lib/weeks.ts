// Weeks of MSC Weekly Opportunities — pure date math (no I/O, no imports), shared by src/lib/weekly.ts
// and the unit tests in scripts/test.
//
// One issue = one calendar week in Bangkok, Monday 00:00 to Sunday 23:59. The admin generator, its
// ZIP, the caption, the cover and the public /weekly page all use the same week, so a post prepared
// on Saturday for Monday shows exactly what the website shows that week.

const TH_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.']

/** Today in Asia/Bangkok, YYYY-MM-DD. */
export function todayBangkok(now = Date.now()): string {
  return new Date(now + 7 * 3_600_000).toISOString().slice(0, 10)
}

/** "11 ม.ค. 2570" */
function thaiDate(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number)
  return `${d} ${TH_MONTHS[m - 1]} ${y + 543}`
}

const DAY_MS = 86_400_000
const BKK_MS = 7 * 3_600_000

export type Week = {
  /** Monday, YYYY-MM-DD */
  monday: string
  /** Last day covered (Sunday of the last week), YYYY-MM-DD */
  last: string
  /** 1 = one week (the Monday post), 2 = two weeks */
  weeks: 1 | 2
  /** Monday 00:00 Bangkok, ms */
  start: number
  /** Monday 00:00 Bangkok after the last week, ms (exclusive) */
  end: number
  /** "11–17 ม.ค. 2570" */
  label: string
  /** MSC Weekly Opportunities issue number of that Monday (null before 11 Jan 2027) */
  issue: number | null
}

function ymdToUtc(ymd: string): number {
  const [y, m, d] = ymd.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}

function utcToYmd(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10)
}

export function addDays(ymd: string, n: number): string {
  return utcToYmd(ymdToUtc(ymd) + n * DAY_MS)
}

/** Monday of the week that contains `ymd`. */
export function mondayOf(ymd: string): string {
  const dow = new Date(ymdToUtc(ymd)).getUTCDay() // 0 = Sunday
  return addDays(ymd, -((dow + 6) % 7))
}

/** The Monday the next post goes out: today when it is Monday, otherwise the coming Monday. */
export function upcomingMonday(today = todayBangkok()): string {
  const dow = new Date(ymdToUtc(today)).getUTCDay()
  return addDays(today, (8 - dow) % 7)
}

/** MSC Weekly Opportunities issue number: #1 on Monday 11 Jan 2027, +1 every week (null before). */
export function weeklyIssue(monday: string): number | null {
  const diff = Math.round((ymdToUtc(mondayOf(monday)) - Date.UTC(2027, 0, 11)) / DAY_MS)
  return diff < 0 ? null : Math.floor(diff / 7) + 1
}

/** "11–17 ม.ค. 2570" (or across months: "28 ธ.ค. 2569 – 3 ม.ค. 2570"). */
export function rangeLabel(first: string, last: string): string {
  const a = thaiDate(first).split(' ')
  const b = thaiDate(last).split(' ')
  if (a[1] === b[1] && a[2] === b[2]) return `${a[0]}–${b[0]} ${b[1]} ${b[2]}`
  if (a[2] === b[2]) return `${a[0]} ${a[1]} – ${b[0]} ${b[1]} ${b[2]}`
  return `${thaiDate(first)} – ${thaiDate(last)}`
}

export function weekOf(monday: string, weeks: 1 | 2 = 1): Week {
  const mon = mondayOf(monday)
  const last = addDays(mon, 7 * weeks - 1)
  const start = ymdToUtc(mon) - BKK_MS
  return { monday: mon, last, weeks, start, end: start + 7 * weeks * DAY_MS, label: rangeLabel(mon, last), issue: weeklyIssue(mon) }
}

/** The week we are in now (what the public /weekly page shows). */
export function currentWeek(today = todayBangkok()): Week {
  return weekOf(mondayOf(today))
}

/** ?week=YYYY-MM-DD (any day — snapped to its Monday), defaulting to the coming post's Monday. */
export function parseWeek(raw: unknown, today = todayBangkok()): string {
  const v = typeof raw === 'string' ? raw : ''
  if (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(ymdToUtc(v)) && utcToYmd(ymdToUtc(v)) === v) return mondayOf(v)
  return upcomingMonday(today)
}

/** ?weeks=2 → two weeks, anything else → one. */
export function parseSpan(raw: unknown): 1 | 2 {
  return Number(raw) === 2 ? 2 : 1
}

/** Day the slides count “อีก N วัน” from: the post's Monday (or today, if the week has begun). */
export function countFrom(week: Week, today = todayBangkok()): string {
  return today > week.monday ? today : week.monday
}

