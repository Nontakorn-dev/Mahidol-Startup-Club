import 'server-only'
import { listPublishedEvents } from '@/lib/data/events'
import { closesAt, isClosed, thaiDate, thaiDeadline, todayBangkok } from '@/lib/format'
import { CATEGORIES } from '@/lib/constants'
import { env } from '@/lib/env'
import type { EventRow } from '@/lib/types'

/** Instagram carousels hold 20 images: cover + up to 18 events + closing slide. */
export const MAX_EVENT_SLIDES = 18
export const WINDOW_OPTIONS = [7, 14] as const
export type WindowDays = (typeof WINDOW_OPTIONS)[number]

export function parseDays(raw: unknown): WindowDays {
  return Number(raw) === 14 ? 14 : 7
}

/** Published events still open that close within the next `days` days, soonest first. */
export async function closingSoon(days: WindowDays): Promise<EventRow[]> {
  const now = Date.now()
  const until = now + days * 86_400_000
  return (await listPublishedEvents())
    .filter((e) => !isClosed(e, now))
    .filter((e) => {
      const c = closesAt(e)
      return c !== null && c.getTime() <= until
    })
    .sort((a, b) => closesAt(a)!.getTime() - closesAt(b)!.getTime())
}

/** "11–17 พ.ย. 2569" (or across months: "28 พ.ย. – 4 ธ.ค. 2569"). */
export function rangeLabel(days: WindowDays): string {
  const start = todayBangkok()
  const [y, m, d] = start.split('-').map(Number)
  const end = new Date(Date.UTC(y, m - 1, d + days - 1)).toISOString().slice(0, 10)
  const a = thaiDate(start).split(' ')
  const b = thaiDate(end).split(' ')
  if (a[1] === b[1] && a[2] === b[2]) return `${a[0]}–${b[0]} ${b[1]} ${b[2]}`
  if (a[2] === b[2]) return `${a[0]} ${a[1]} – ${b[0]} ${b[1]} ${b[2]}`
  return `${thaiDate(start)} – ${thaiDate(end)}`
}

/** Caption to paste under the IG post. */
export function weeklyCaption(events: EventRow[], days: WindowDays): string {
  const site = env.siteUrl.replace(/^https?:\/\//, '')
  const list = events
    .slice(0, MAX_EVENT_SLIDES)
    .map((e, i) => `${i + 1}. ${e.title}${e.organizer ? ` (${e.organizer})` : ''}\n   ⏰ ปิดรับ ${thaiDeadline(e)}${e.benefit ? `\n   🏆 ${e.benefit}` : ''}`)
    .join('\n\n')
  const more = events.length > MAX_EVENT_SLIDES ? `\n\n…และอีก ${events.length - MAX_EVENT_SLIDES} งาน ดูครบที่เว็บ` : ''
  const cats = [...new Set(events.map((e) => CATEGORIES[e.category]))].join(' · ')
  return [
    `🔥 ${days === 7 ? 'งานแข่ง & ทุน ปิดรับสัปดาห์นี้' : 'งานแข่ง & ทุน ปิดรับใน 2 สัปดาห์นี้'} (${rangeLabel(days)})`,
    cats ? `รวม ${events.length} งาน: ${cats}` : '',
    '',
    list + more,
    '',
    `📌 รายละเอียด + ลิงก์สมัครทุกงานอยู่ที่ ${site} (ลิงก์ใน bio)`,
    '👥 ยังไม่มีทีม? ลงประกาศหาเพื่อนร่วมทีมได้ฟรีบนเว็บ',
    '🔔 เชื่อม LINE รับแจ้งเตือนก่อนปิดรับ 3 วัน',
    '',
    `#MahidolStartupClub #MahidolUniversity #งานแข่ง #ทุนการศึกษา #Startup #Hackathon #Competition`,
  ]
    .filter((l, i, arr) => !(l === '' && arr[i - 1] === ''))
    .join('\n')
}

/** Slide n of the carousel: 0 = cover, 1…k = events, k+1 = closing slide. Null when out of range. */
export async function renderWeeklySlide(n: number, events: EventRow[], days: WindowDays): Promise<Buffer | null> {
  const { renderCover, renderEventSlide, renderOutro } = await import('@/lib/cards/weekly-slides')
  const shown = events.slice(0, MAX_EVENT_SLIDES)
  if (n === 0) return renderCover(events, rangeLabel(days), days)
  if (n >= 1 && n <= shown.length) return renderEventSlide(shown[n - 1], n, shown.length)
  if (n === shown.length + 1) return renderOutro()
  return null
}

export function slideCount(events: EventRow[]): number {
  return Math.min(events.length, MAX_EVENT_SLIDES) + 2
}
