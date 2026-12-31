import 'server-only'
import { listPublishedEvents } from '@/lib/data/events'
import { closesAt, isClosed, thaiDeadline } from '@/lib/format'
import { CATEGORIES } from '@/lib/constants'
import { env } from '@/lib/env'
import type { EventRow } from '@/lib/types'
import { releaseNow } from '@/lib/release-logic'
import { countFrom, todayBangkok, type Week } from '@/lib/weeks'

export { addDays, countFrom, currentWeek, mondayOf, parseSpan, parseWeek, rangeLabel, upcomingMonday, weekOf, weeklyIssue, type Week } from '@/lib/weeks'

/**
 * Today in Bangkok on the campaign clock — the real date in production; local launch-day tests set
 * MSC_TEST_NOW, and the weekly pages follow it like the release rules do.
 */
export function weeklyToday(): string {
  return todayBangkok(releaseNow())
}

/** Instagram carousels hold 20 images: cover + up to 18 events + closing slide. */
export const MAX_EVENT_SLIDES = 18

/**
 * Published events that close within the week (Bangkok calendar days, not “the next 168 hours”),
 * soonest first. Events already closed — at the start of the week, or now if the week has begun —
 * are left out.
 */
export async function closingInWeek(week: Week, now = releaseNow()): Promise<EventRow[]> {
  const asOf = Math.max(now, week.start)
  return (await listPublishedEvents())
    .filter((e) => {
      const c = closesAt(e)?.getTime()
      return c !== undefined && c >= week.start && c < week.end && !isClosed(e, asOf)
    })
    .sort((a, b) => closesAt(a)!.getTime() - closesAt(b)!.getTime())
}

/** Caption to paste under the IG post. `weeklyPage`: link to /weekly (once that page is public). */
export function weeklyCaption(events: EventRow[], week: Week, opts: { weeklyPage?: boolean } = {}): string {
  const site = env.siteUrl.replace(/^https?:\/\//, '') + (opts.weeklyPage ? '/weekly' : '')
  const issue = week.issue
  const list = events
    .slice(0, MAX_EVENT_SLIDES)
    .map((e, i) => `${i + 1}. ${e.title}${e.organizer ? ` (${e.organizer})` : ''}\n   ⏰ ปิดรับ ${thaiDeadline(e)}${e.benefit ? `\n   🏆 ${e.benefit}` : ''}`)
    .join('\n\n')
  const more = events.length > MAX_EVENT_SLIDES ? `\n\n…และอีก ${events.length - MAX_EVENT_SLIDES} งาน ดูครบที่เว็บ` : ''
  const cats = [...new Set(events.map((e) => CATEGORIES[e.category]))].join(' · ')
  return [
    `🔥 ${week.weeks === 1 ? `MSC Weekly Opportunities${issue ? ` #${issue}` : ''} — งานแข่ง & ทุน ปิดรับสัปดาห์นี้` : 'งานแข่ง & ทุน ปิดรับใน 2 สัปดาห์นี้'} (${week.label})`,
    cats ? `รวม ${events.length} งาน: ${cats}` : '',
    '',
    list + more,
    '',
    `📌 รายละเอียด + ลิงก์สมัครทุกงานอยู่ที่ ${site} (ลิงก์ใน bio)`,
    '👥 ยังไม่มีทีม? ลงประกาศหาเพื่อนร่วมทีมได้ฟรีบนเว็บ',
    '🔔 เชื่อม LINE รับแจ้งเตือนก่อนปิดรับ 3 วัน',
    '',
    `#MSCWeekly #MahidolStartupClub #MahidolUniversity #งานแข่ง #ทุนการศึกษา #Startup #Hackathon #Competition`,
  ]
    .filter((l, i, arr) => !(l === '' && arr[i - 1] === ''))
    .join('\n')
}

/** Slide n of the carousel: 0 = cover, 1…k = events, k+1 = closing slide. Null when out of range. */
export async function renderWeeklySlide(n: number, events: EventRow[], week: Week): Promise<Buffer | null> {
  const { renderCover, renderEventSlide, renderOutro } = await import('@/lib/cards/weekly-slides')
  const shown = events.slice(0, MAX_EVENT_SLIDES)
  if (n === 0) return renderCover(events, week)
  if (n >= 1 && n <= shown.length) return renderEventSlide(shown[n - 1], n, shown.length, countFrom(week, weeklyToday()))
  if (n === shown.length + 1) return renderOutro()
  return null
}

export function slideCount(events: EventRow[]): number {
  return Math.min(events.length, MAX_EVENT_SLIDES) + 2
}
