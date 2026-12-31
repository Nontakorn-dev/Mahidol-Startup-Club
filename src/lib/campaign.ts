import 'server-only'
import type { Viewer } from '@/lib/auth'
import { canSee, type Feature } from '@/lib/features'
import { cardThemeAt } from '@/lib/constants'
import { releaseNow } from '@/lib/release-logic'

/** START SOMETHING. 2027 — one identity, four chapters through January. */
export const CAMPAIGN = {
  name: 'START SOMETHING. 2027',
  hashtag: '#StartSomething2027',
  path: '/start-something',
}

export type Chapter = {
  feature: Feature
  no: string
  date: string
  title: string
  kicker: string
  blurb: string
  href: string
  cta: string
  /** Short phrase for copy built from the chapters that are out ("หาทีม", "รู้จักสายของตัวเอง" …). */
  pitch: string
  /** Its part of the hub's meta description. */
  meta: string
  /** CSS accent for the chapter tile. */
  accent: 'yellow' | 'orange' | 'blue' | 'navy'
}

export const CHAPTERS: Chapter[] = [
  {
    feature: 'cards',
    no: '01',
    date: '1 ม.ค.',
    title: 'New Year, New Team.',
    kicker: 'การ์ด 2027 Limited Edition',
    blurb: 'สร้างการ์ดโปรไฟล์ การ์ดหาทีม หรือการ์ดชวนคนเข้าทีม พร้อม My 2027 Goal แล้วแชร์ลง IG Story ได้ในคลิกเดียว',
    href: '/me',
    cta: 'สร้างการ์ดของฉัน',
    pitch: 'หาทีม',
    meta: 'สร้างการ์ดหาทีม 2027',
    accent: 'yellow',
  },
  {
    feature: 'fortune',
    no: '02',
    date: '2 ม.ค.',
    title: 'Founder Fortune 2027',
    kicker: 'เซียมซีสตาร์ตอัป',
    blurb: 'ตอบคำถามสั้นๆ รู้ว่าคุณเป็น Founder สายไหน แล้วเขย่าเซียมซีหาคู่หูที่เข้ากับคุณ เล่นฟรี ไม่ต้องล็อกอิน',
    href: '/fortune',
    cta: 'เขย่าเซียมซี',
    pitch: 'รู้จักสายของตัวเอง',
    meta: 'เขย่าเซียมซีสตาร์ตอัป',
    accent: 'orange',
  },
  {
    feature: 'decks',
    no: '03',
    date: '5 ม.ค.',
    title: 'Behind the Pitch.',
    kicker: 'คลัง Pitch Deck',
    blurb: 'เปิดเด็คจริงของสตาร์ตอัปที่ระดมทุนสำเร็จ พร้อมสรุปภาษาไทยว่าเล่า Problem, Solution และ Business Model เก่งตรงไหน',
    href: '/decks',
    cta: 'เปิดคลัง Pitch Deck',
    pitch: 'เรียนรู้จากเด็คจริง',
    meta: 'เปิดคลัง Pitch Deck',
    accent: 'blue',
  },
  {
    feature: 'weekly',
    no: '04',
    date: 'ทุกวันจันทร์ ตั้งแต่ 11 ม.ค.',
    title: 'MSC Weekly Opportunities',
    kicker: 'งานแข่ง & ทุน ปิดรับสัปดาห์นี้',
    blurb: 'สรุปงานแข่งและทุนที่ใกล้ปิดรับทุกเช้าวันจันทร์ ไม่พลาดเดดไลน์ พร้อมหาเพื่อนร่วมทีมได้ทันที',
    href: '/weekly',
    cta: 'ดูงานปิดรับสัปดาห์นี้',
    pitch: 'ไม่พลาดงานแข่ง',
    meta: 'สรุปงานแข่งทุกวันจันทร์',
    accent: 'navy',
  },
]

/** "ก", "ก และ ข", "ก ข และ ค" */
export function thaiList(items: string[]): string {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(' ')} และ ${items[items.length - 1]}`
}

/** Campaign copy from the chapters that are out — never names a chapter that isn't released yet. */
export function campaignLine(chapters: Chapter[]): string {
  return chapters.length ? `ปีนี้อย่าเริ่มคนเดียว — ${thaiList(chapters.map((c) => c.pitch))}` : 'ปีนี้อย่าเริ่มคนเดียว'
}

export function campaignDescription(chapters: Chapter[]): string {
  const base = 'แคมเปญเดือนมกราคม 2027 ของ Mahidol Startup Club'
  return chapters.length ? `${base} — ${thaiList(chapters.map((c) => c.meta))}` : base
}

/**
 * Chapters this viewer may see (each follows its own release) — never tease what isn't out yet. The
 * campaign's own page passes canOpen, so an admin finds every chapter there before the launch.
 */
export async function visibleChapters(viewer: Viewer | null, may: typeof canSee = canSee): Promise<Chapter[]> {
  const shown = await Promise.all(CHAPTERS.map((c) => may(c.feature, viewer)))
  return CHAPTERS.filter((_, i) => shown[i])
}

/** Share cards are in the 2027 Limited Edition template now (through January, for everyone); classic afterwards. */
export function y2027ThemeOn(): boolean {
  return cardThemeAt(releaseNow()) === 'y2027'
}
