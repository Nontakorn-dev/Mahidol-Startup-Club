// Founder Fortune 2027 — เซียมซีสตาร์ตอัป. Eight founder types, each with an emblem (inline SVG,
// also drawn on the share card), a description, strengths, watch-outs and a lucky partner.
// Shared by the /fortune pages (client + server) and the card renderer. Content: campaign-2027/02-founder-fortune.

import type { Track } from '@/lib/constants'

export type FortuneKey = 'builder' | 'pitcher' | 'creator' | 'strategist' | 'connector' | 'visionary' | 'hustler' | 'allrounder'

export type FortuneType = {
  key: FortuneKey
  /** Stick number (เซียมซีใบที่ …). */
  stick: number
  name: string
  th: string
  tagline: string
  strengths: [string, string, string]
  watchOut: [string, string]
  partner: FortuneKey
  partnerWhy: string
  luckyItem: string
  mission: string
  /** What this type adds to somebody else's team (shown when it is drawn as the partner). */
  brings: string
  /** Card colour, and the text colour that reads on it. */
  color: string
  ink: string
}

export const FORTUNES: FortuneType[] = [
  {
    key: 'builder',
    stick: 7,
    name: 'Builder',
    th: 'สายสร้าง',
    tagline: 'คุณเป็นผู้สร้าง ที่สามารถรังสรรค์สิ่งที่ใกล้ตัวที่สุดเป็นผลงานในทีม',
    strengths: ['เปลี่ยนไอเดียเป็นต้นแบบได้ในสุดสัปดาห์เดียว', 'แก้ปัญหาเฉพาะหน้าเก่ง ไม่ตื่นตูม', 'ทีมเชื่อใจเพราะเห็นผลงานจริง'],
    watchOut: ['หลงรักฟีเจอร์จนลืมถามผู้ใช้', 'ทำคนเดียวจนเหนื่อย — ปีนี้ต้องหัดส่งต่องาน'],
    partner: 'pitcher',
    partnerWhy: 'คุณสร้างของดี Pitcher ทำให้โลกรู้ว่ามันดี',
    luckyItem: 'Git commit แรกของปี',
    mission: 'ปล่อย MVP ให้มีผู้ใช้จริง 10 คนแรก',
    brings: 'ลงมือทำต้นแบบให้ทีมมีของจริงไปลองกับผู้ใช้',
    color: '#1650DC',
    ink: '#FFFFFF',
  },
  {
    key: 'pitcher',
    stick: 12,
    name: 'Pitcher',
    th: 'สายพิตช์',
    tagline: 'คุณมีวาทศิลป์ที่สามารถถ่ายทอดไอเดียต่างๆให้ผู้ฟังคล้อยตามอยากร่วมทีมด้วย',
    strengths: ['เล่าปัญหาให้คนฟังรู้สึกตามได้ใน 30 วินาที', 'ชวนคนเข้าทีมและปิดดีลเก่ง', 'อ่านคนฟังออก ปรับเรื่องเล่าได้สด'],
    watchOut: ['สัญญาเกินกว่าที่ทีมทำทัน', 'ซ้อมพิตช์มากกว่าคุยกับลูกค้าจริง'],
    partner: 'builder',
    partnerWhy: 'คุณขายฝันเก่ง Builder ทำให้ฝันนั้นจับต้องได้',
    luckyItem: 'สไลด์ Problem ที่มีภาพเดียวแต่คนจำได้',
    mission: 'ขึ้นเวทีพิตช์อย่างน้อย 1 รายการ และเก็บ feedback 3 ข้อ',
    brings: 'เล่าสิ่งที่ทีมทำให้คนฟังเข้าใจและอยากเอาด้วย',
    color: '#F97316',
    ink: '#0D1F3F',
  },
  {
    key: 'creator',
    stick: 3,
    name: 'Creator',
    th: 'สายครีเอต',
    tagline: 'คุณคิดค้นสิ่งใหม่ๆมาเป็นผลงานได้เสมอ แม้มันจะดูเป็นไปได้ยากก็ตาม',
    strengths: ['มองจากมุมผู้ใช้โดยธรรมชาติ', 'ทำให้ของซับซ้อนดูเข้าใจง่าย', 'สร้างแบรนด์ที่คนจำได้'],
    watchOut: ['ขัดเกลาไม่จบจนเลยกำหนดส่ง', 'เกรงใจ ไม่กล้าบอกว่าดีไซน์นี้ไม่เวิร์ก'],
    partner: 'strategist',
    partnerWhy: 'คุณทำให้คนรัก Strategist ทำให้ความรักนั้นกลายเป็นธุรกิจ',
    luckyItem: 'ไฟล์ Figma ที่ตั้งชื่อเลเยอร์ครบทุกชั้น',
    mission: 'ทำ User Test กับคนจริง 5 คน และแก้ 1 จุด',
    brings: 'ทำให้ผลงานของทีมสวย ใช้ง่าย และคนจำได้',
    color: '#FFC726',
    ink: '#0D1F3F',
  },
  {
    key: 'strategist',
    stick: 21,
    name: 'Strategist',
    th: 'สายวางแผน',
    tagline: 'คุณเป็นนักวางแผนตัวยง แม้แผนการยุ่งเหยินแค่ไหนคุณเอาอยู่',
    strengths: ['เห็นภาพใหญ่และความเสี่ยงล่วงหน้า', 'แปลงไอเดียเป็น Business Model ที่ไปต่อได้', 'ตัดสินใจด้วยข้อมูล ไม่ใช่อารมณ์'],
    watchOut: ['คิดนานจนตลาดเปลี่ยน', 'สเปรดชีตสวย แต่ยังไม่ได้คุยกับลูกค้า'],
    partner: 'creator',
    partnerWhy: 'คุณวางทางที่ใช่ Creator ทำให้ทางนั้นน่าเดิน',
    luckyItem: 'Lean Canvas หนึ่งหน้าที่เขียนด้วยดินสอ',
    mission: 'สัมภาษณ์ลูกค้า 5 คน เพื่อพิสูจน์สมมติฐาน',
    brings: 'วางแผน ดูตัวเลข และบอกได้ว่าควรทำอะไรก่อน',
    color: '#23408E',
    ink: '#FFFFFF',
  },
  {
    key: 'connector',
    stick: 9,
    name: 'Connector',
    th: 'สายคอนเนกชัน',
    tagline: 'คุณเป็นคนที่เข้าสังคมได้ง่าย เปรียบเสมือนสะพานที่เชื่อมโยงถึงทุกคนในทีม',
    strengths: ['ชวนคนเก่งมาร่วมทีมได้', 'ทำให้คนแปลกหน้ากลายเป็นพาร์ตเนอร์', 'รู้ว่าใครถนัดอะไร'],
    watchOut: ['รับปากทุกงานจนไม่มีเวลาโฟกัสของตัวเอง', 'รู้จักคนเยอะ แต่ยังไม่กล้าขอความช่วยเหลือ'],
    partner: 'allrounder',
    partnerWhy: 'คุณพาคนที่ใช่มาเจอกัน All-Rounder ทำให้ทุกคนทำงานด้วยกันได้จริง',
    luckyItem: 'QR โปรไฟล์ที่แชร์ไว้ใน IG Story',
    mission: 'จับคู่คน 2 คน ให้รู้จักกันจนเกิดทีมใหม่',
    brings: 'พาทีมไปเจอคนที่ใช่ ทั้งเมนเทอร์ พาร์ตเนอร์ และสมาชิกใหม่',
    color: '#0B8F83',
    ink: '#FFFFFF',
  },
  {
    key: 'visionary',
    stick: 1,
    name: 'Visionary',
    th: 'สายวิสัยทัศน์',
    tagline: 'คุณมีสัญชาตญาณที่แม่นยำ สามารถมองปัญหาต่างๆได้ทะลุปรุโปร่ง แม้ปัญหาจะยากก็ตาม',
    strengths: ['ตั้งคำถาม “ทำไม” ที่ทำให้ทีมมีพลัง', 'มองเห็นเทรนด์ก่อนคนอื่น', 'ทำให้คนอยากร่วมฝัน'],
    watchOut: ['ไอเดียใหม่มาทุกสัปดาห์จนทีมตามไม่ทัน', 'ฝันไกล แต่ยังไม่มีก้าวแรก'],
    partner: 'hustler',
    partnerWhy: 'คุณเห็นปลายทาง Hustler พาทีมวิ่งไปถึงจริง',
    luckyItem: 'สมุดจดไอเดียที่มีหน้า “ทำแล้ว”',
    mission: 'เขียนวิสัยทัศน์ 1 ประโยค แล้วแตกเป็นเป้าหมาย 90 วัน',
    brings: 'ชี้ปลายทางให้ทีมรู้ว่ากำลังทำเรื่องนี้ไปเพื่ออะไร',
    color: '#7A3E9D',
    ink: '#FFFFFF',
  },
  {
    key: 'hustler',
    stick: 18,
    name: 'Hustler',
    th: 'สายลุย',
    tagline: 'เป้าหมายมีไว้พุ่งชน ฉันทำได้ทุกอย่างที่ทีมต้องการ',
    strengths: ['ไม่กลัวคำปฏิเสธ', 'หาลูกค้าและผู้ใช้กลุ่มแรกได้ไว', 'ทำให้ทีมขยับเร็ว'],
    watchOut: ['วิ่งเร็วจนลืมดูทิศ', 'รับทุกโอกาสจนทีมหมดแรง'],
    partner: 'visionary',
    partnerWhy: 'คุณพาทีมวิ่ง Visionary บอกว่าควรวิ่งไปทางไหน',
    luckyItem: 'รายชื่อลูกค้าเป้าหมาย 20 คนแรก',
    mission: 'ทักว่าที่ลูกค้า 20 คน และปิดการขายรายแรก',
    brings: 'ออกไปหาลูกค้าและพาทีมขยับได้ทุกวัน',
    color: '#D8342B',
    ink: '#FFFFFF',
  },
  {
    key: 'allrounder',
    stick: 27,
    name: 'All-Rounder',
    th: 'สายรอบด้าน',
    tagline: 'ทีมขาดตรงไหน ฉันมักจะอุดรอยรั่วได้ทันที',
    strengths: ['เข้าใจภาษาทั้งฝั่งเทคและฝั่งธุรกิจ', 'อุดช่องโหว่ของทีมได้ทันที', 'เหมาะเป็นหัวหน้าทีมคนแรก'],
    watchOut: ['ทำทุกอย่างเองจนไม่มีอะไรเด่น', 'ไม่กล้ามอบหมายงาน'],
    partner: 'connector',
    partnerWhy: 'คุณทำได้ทุกอย่าง Connector หาคนเก่งเฉพาะด้านมาเสริมให้ไปไกลกว่าเดิม',
    luckyItem: 'To-do list ที่มีชื่อเพื่อนร่วมทีมอยู่ในนั้น',
    mission: 'เลือก 1 ทักษะ ฝึก 30 วัน แล้วโชว์ผลงานให้ทีมดู',
    brings: 'เติมงานที่ยังไม่มีคนทำ และช่วยให้ทุกคนทำงานเข้ากัน',
    color: '#3C8C40',
    ink: '#FFFFFF',
  },
]

export const FORTUNE_KEYS = FORTUNES.map((f) => f.key)

export function fortuneOf(key: string): FortuneType | null {
  return FORTUNES.find((f) => f.key === key) ?? null
}

const TH_DIGITS = ['๐', '๑', '๒', '๓', '๔', '๕', '๖', '๗', '๘', '๙']
export function thaiNumber(n: number): string {
  return String(n).replace(/\d/g, (d) => TH_DIGITS[Number(d)])
}

/**
 * How far (in em) a Thai numeral in Kanit Black must move up to sit in the middle of its line: the digits
 * have no room above them like letters do, and ๑ also hangs below the line. Heights are the font's own.
 */
export function numeralLift(n: number): number {
  const TOP = [0.484, 0.484, 0.54, 0.484, 0.54, 0.54, 0.54, 0.54, 0.527, 0.52]
  const digits = String(n).split('').map(Number)
  const top = Math.max(...digits.map((d) => TOP[d]))
  const below = digits.includes(1) ? 0.111 : 0.01
  return 0.3525 - (top - below) / 2
}

/** Co-founder track closest to a founder type (null = no single track fits). */
const SEEK: Record<FortuneKey, Track | null> = {
  builder: 'tech',
  pitcher: 'business',
  creator: 'design',
  strategist: 'business',
  connector: null,
  visionary: null,
  hustler: 'marketing',
  allrounder: null,
}

/** Where "หาคู่หู" goes: co-founder posts in the partner's field, or all team posts. */
export function partnerHref(partner: FortuneKey): string {
  const seek = SEEK[partner]
  return seek ? `/teams?tab=cofounder&seek=${seek}` : '/teams'
}

/** One finished draw: the person's own type, a second one when they are strong in two, and the partner. */
export type FortuneDraw = { main: FortuneKey; second: FortuneKey | null; partner: FortuneKey }

const isKey = (k: unknown): k is FortuneKey => typeof k === 'string' && FORTUNE_KEYS.includes(k as FortuneKey)

/** Read a draw from the address (/fortune/creator?with=builder&pair=strategist). Bad values fall back. */
export function parseDraw(type: string, second?: unknown, pair?: unknown): FortuneDraw | null {
  const f = fortuneOf(type)
  if (!f) return null
  const s = isKey(second) && second !== f.key ? second : null
  const partner = isKey(pair) && pair !== f.key && pair !== s ? pair : f.partner !== s ? f.partner : fortuneOf(s!)!.partner
  return { main: f.key, second: s, partner: partner === f.key ? otherThan(f.key, s) : partner }
}
/** When a pair are each other's lucky partner and somebody is both, any third type will do. */
const otherThan = (a: FortuneKey, b: FortuneKey | null) => FORTUNE_KEYS.find((k) => k !== a && k !== b)!

export function drawQuery(d: FortuneDraw): string {
  return new URLSearchParams({ ...(d.second ? { with: d.second } : {}), pair: d.partner }).toString()
}

/** Why this partner suits this person, in one sentence. */
export function pairReason(main: FortuneKey, partner: FortuneKey): string {
  const f = fortuneOf(main)!
  return f.partner === partner ? f.partnerWhy : `${fortuneOf(partner)!.name} จะช่วย${fortuneOf(partner)!.brings}`
}

// ------------------------------------------------------------------ emblems (flat, 400×400 drawings)

const CREAM = '#FFF9EC'
const NAVY = '#0D1F3F'
const SUN = '#FFC726'

/** The emblem itself. On navy the second colour is the type's own; on the type's colour it is navy. */
function glyph(key: FortuneKey, onNavy: boolean): string {
  const color = fortuneOf(key)!.color
  const a = onNavy ? color : NAVY
  switch (key) {
    case 'builder':
      return `<path d="M46 212H192V358H46ZM208 212H354V358H208Z" fill="${CREAM}"/><rect x="127" y="46" width="146" height="146" fill="${a}" transform="rotate(-14 200 119)"/>`
    case 'pitcher':
      return `<path d="M282 128A72 72 0 0 1 282 272Z" fill="${a}"/><rect x="92" y="250" width="62" height="104" fill="${a}"/><path d="M48 150H130L282 52V348L130 250H48Z" fill="${CREAM}"/>`
    case 'creator': {
      const c = onNavy ? CREAM : NAVY
      return `<g transform="rotate(45 200 200)"><rect x="150" y="6" width="100" height="58" fill="${c}"/><rect x="150" y="74" width="100" height="212" fill="${a}"/><path d="M150 296H250L200 394Z" fill="${c}"/></g>`
    }
    case 'strategist':
      return `<circle cx="182" cy="218" r="127" fill="none" stroke="${CREAM}" stroke-width="46"/><circle cx="182" cy="218" r="58" fill="${SUN}"/><path d="M182 218L322 78" stroke="${CREAM}" stroke-width="22"/><path d="M282 118V54L346 4V54H396L346 118Z" fill="${SUN}"/>`
    case 'connector':
      return `<path d="M200 76V324M76 200H324" stroke="${CREAM}" stroke-width="22"/><circle cx="200" cy="200" r="66" fill="${a}"/><g fill="${CREAM}"><circle cx="200" cy="66" r="46"/><circle cx="200" cy="334" r="46"/><circle cx="66" cy="200" r="46"/><circle cx="334" cy="200" r="46"/></g>`
    case 'visionary':
      return `<path d="M20 200A212 212 0 0 1 380 200A212 212 0 0 1 20 200Z" fill="${CREAM}"/><circle cx="200" cy="200" r="82" fill="${NAVY}"/><circle cx="200" cy="200" r="48" fill="${color}"/>`
    case 'hustler':
      return `<circle cx="200" cy="200" r="164" fill="${a}"/><path d="M236 20L92 224H186L160 380L312 168H214Z" fill="${CREAM}"/>`
    case 'allrounder': {
      const petal = 'M200 200Q88 140 200 30Q312 140 200 200Z'
      return [CREAM, a, CREAM, a].map((c, i) => `<path d="${petal}" fill="${c}" transform="rotate(${i * 90} 200 200)"/>`).join('')
    }
  }
}

/** Emblem only (for a navy tile), no background. */
export function fortuneGlyph(key: FortuneKey, size = 240): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 400 400" aria-hidden="true">${glyph(key, true)}</svg>`
}

/** Emblem on a tile in the type's colour. `round` = corner radius in 600ths of the tile. */
export function fortuneArt(key: FortuneKey, size = 240, round = 110): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 600 600" aria-hidden="true"><rect width="600" height="600" rx="${round}" fill="${fortuneOf(key)!.color}"/><g transform="translate(108 108) scale(.96)">${glyph(key, false)}</g></svg>`
}
