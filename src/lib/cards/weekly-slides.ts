import 'server-only'
import { createCanvas, type Image, type SKRSContext2D } from '@napi-rs/canvas'
import { BODY, C, HEAD, brandBackground, drawContain, drawCover, fillRound, fit, font, pill, publicImage, qrImage, registerFonts, remoteImage, roundRect, wrap } from './canvas'
import { closesAt, closingTime, thaiDate } from '@/lib/format'
import { CATEGORIES } from '@/lib/constants'
import { env } from '@/lib/env'
import type { EventRow } from '@/lib/types'
import type { Week } from '@/lib/weeks'

// "งานแข่งปิดรับสัปดาห์นี้" — an Instagram carousel (1080×1350, 4:5) built from the events table:
// cover, one slide per event, closing slide.

export const SLIDE = { w: 1080, h: 1350 }
const TH_DAYS = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์']

function closeDate(e: EventRow): string {
  return new Date(closesAt(e)!.getTime() + 7 * 3_600_000).toISOString().slice(0, 10)
}

/** "วันพุธที่ 12 พ.ย. 2569 · 20:00 น." */
function closeLine(e: EventRow): string {
  const d = closeDate(e)
  const [y, m, day] = d.split('-').map(Number)
  const dow = TH_DAYS[new Date(Date.UTC(y, m - 1, day)).getUTCDay()]
  const t = closingTime(e)
  return `วัน${dow}ที่ ${thaiDate(d)}${t ? ` · ${t}` : ''}`
}

/** Calendar days from `from` to `to` (both YYYY-MM-DD). */
function daysBetween(from: string, to: string): number {
  const [a, b] = [from, to].map((d) => {
    const [y, m, day] = d.split('-').map(Number)
    return Date.UTC(y, m - 1, day)
  })
  return Math.round((b - a) / 86_400_000)
}

/**
 * Badge by calendar day, counted from the day the post goes up (`from`: the issue's Monday, or today
 * once that week has begun) — a carousel made on Saturday for Monday says what is true on Monday.
 */
function urgencyBadge(e: EventRow, from: string): { text: string; bg: string; fg: string } {
  const n = daysBetween(from, closeDate(e))
  if (n <= 0) return { text: 'ปิดรับวันนี้!', bg: C.red, fg: C.white }
  if (n === 1) return { text: 'ปิดรับพรุ่งนี้', bg: C.red, fg: C.white }
  if (n <= 3) return { text: `อีก ${n} วันปิดรับ`, bg: C.orange, fg: C.white }
  return { text: `อีก ${n} วันปิดรับ`, bg: C.yellow, fg: C.navy }
}

async function canvasFor(draw: (ctx: SKRSContext2D) => Promise<void> | void): Promise<Buffer> {
  registerFonts()
  const canvas = createCanvas(SLIDE.w, SLIDE.h)
  const ctx = canvas.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  await draw(ctx)
  return canvas.encode('png')
}

async function logoPill(ctx: SKRSContext2D, x: number, y: number, h: number, align: 'left' | 'center' = 'left') {
  const logo = await publicImage('assets/logo-2026.png')
  const lh = h - 30
  const lw = (logo.width / logo.height) * lh
  const w = lw + 64
  const px = align === 'center' ? (SLIDE.w - w) / 2 : x
  ctx.save()
  ctx.shadowColor = 'rgba(6, 20, 60, 0.3)'
  ctx.shadowBlur = 36
  ctx.shadowOffsetY = 10
  fillRound(ctx, px, y, w, h, h / 2, C.white)
  ctx.restore()
  ctx.drawImage(logo, px + 32, y + 15, lw, lh)
  return w
}

// ------------------------------------------------------------------ cover

export async function renderCover(events: Pick<EventRow, 'title' | 'poster_url'>[], week: Week): Promise<Buffer> {
  const range = week.label
  // Up to 3 of the soonest events for the fan, those with a poster first.
  const first = events.slice(0, 6)
  const imgs = await Promise.all(first.map((e) => remoteImage(e.poster_url)))
  const fan = first
    .map((e, i) => ({ e, img: imgs[i] as Image | null }))
    .sort((a, b) => Number(Boolean(b.img)) - Number(Boolean(a.img)))
    .slice(0, 3)
  return canvasFor(async (ctx) => {
    const W = SLIDE.w
    brandBackground(ctx, W, SLIDE.h)
    await logoPill(ctx, 64, 64, 112)

    let y = 300
    font(ctx, HEAD, 500, 38)
    ctx.fillStyle = C.yellow
    const issue = week.issue
    ctx.fillText(week.weeks === 1 ? `MSC WEEKLY OPPORTUNITIES${issue ? ` · #${issue}` : ''}` : 'NEXT 2 WEEKS', 64, y)
    y += 120
    font(ctx, HEAD, 600, 116)
    ctx.fillStyle = C.white
    ctx.fillText('งานแข่ง & ทุน', 64, y)
    y += 136
    font(ctx, HEAD, 600, 128)
    ctx.fillStyle = C.yellow
    ctx.fillText(week.weeks === 1 ? 'ปิดรับสัปดาห์นี้' : 'ใกล้ปิดรับ', 64, y)
    y += 56
    const rw = pill(ctx, range, 64, y, { size: 38, bg: C.white, fg: C.navy, family: HEAD, weight: 500, h: 78, padX: 32 })
    pill(ctx, `${events.length} งาน`, 64 + rw + 18, y, { size: 38, bg: C.orange, fg: C.white, family: HEAD, weight: 600, h: 78, padX: 32 })

    // Fanned posters (or title cards when no poster) along the bottom
    const base = SLIDE.h - 120
    const pw = 300
    const ph = 400
    const slots = [
      { cx: W / 2 - 290, rot: -0.14 },
      { cx: W / 2 + 290, rot: 0.14 },
      { cx: W / 2, rot: 0 },
    ]
    fan.forEach(({ e, img }, i) => {
      const slot = slots[fan.length === 1 ? 2 : i]
      ctx.save()
      ctx.translate(slot.cx, base - ph / 2 + (slot.rot ? 30 : 0))
      ctx.rotate(slot.rot)
      ctx.shadowColor = 'rgba(0,0,0,0.35)'
      ctx.shadowBlur = 40
      ctx.shadowOffsetY = 16
      fillRound(ctx, -pw / 2 - 10, -ph / 2 - 10, pw + 20, ph + 20, 28, C.white)
      ctx.shadowColor = 'transparent'
      if (img) drawCover(ctx, img, -pw / 2, -ph / 2, pw, ph, 20, true)
      else {
        fillRound(ctx, -pw / 2, -ph / 2, pw, ph, 20, C.brandSoft)
        font(ctx, HEAD, 600, 36)
        ctx.fillStyle = C.navy
        wrap(ctx, e.title, pw - 48, 6).forEach((l, j) => ctx.fillText(l, -pw / 2 + 24, -ph / 2 + 70 + j * 48))
      }
      ctx.restore()
    })
    if (!fan.length) {
      font(ctx, BODY, 400, 34)
      ctx.fillStyle = 'rgba(255,255,255,0.85)'
      ctx.fillText('ไม่มีงานที่ปิดรับในช่วงนี้', 64, base - 200)
    }

    // swipe hint
    font(ctx, HEAD, 500, 30)
    const hint = 'ปัดดูทั้งหมด  →'
    const hw = ctx.measureText(hint).width + 56
    fillRound(ctx, W - 64 - hw, 88, hw, 64, 32, 'rgba(255,255,255,0.16)')
    ctx.fillStyle = C.white
    ctx.fillText(hint, W - 64 - hw + 28, 131)
  })
}

// ------------------------------------------------------------------ one event

export async function renderEventSlide(e: EventRow, index: number, total: number, from: string): Promise<Buffer> {
  return drawEventSlide(e, index, total, from)
}

/** For the internal planning guide only. Never infer deadlines from an empty slot. */
export async function renderEventTemplate(index: number, total: number): Promise<Buffer> {
  return drawEventSlide(null, index, total, '')
}

async function drawEventSlide(e: EventRow | null, index: number, total: number, from: string): Promise<Buffer> {
  const poster = e ? await remoteImage(e.poster_url) : null
  return canvasFor(async (ctx) => {
    const W = SLIDE.w
    const H = SLIDE.h
    const M = 64
    const w = W - 2 * M
    ctx.fillStyle = C.bg
    ctx.fillRect(0, 0, W, H)
    // top brand strip
    const g = ctx.createLinearGradient(0, 0, W, 0)
    g.addColorStop(0, C.brand)
    g.addColorStop(1, C.navy2)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, 14)

    // header: counter + urgency
    let y = 56
    pill(ctx, `${index} / ${total}`, M, y, { size: 28, bg: C.brandSoft, fg: C.brand, family: HEAD, weight: 600, h: 60, padX: 26 })
    const u = e ? urgencyBadge(e, from) : { text: 'แม่แบบ', bg: C.yellow, fg: C.navy }
    font(ctx, HEAD, 600, 32)
    const uw = ctx.measureText(u.text).width + 56
    pill(ctx, u.text, W - M - uw, y, { size: 32, bg: u.bg, fg: u.fg, family: HEAD, weight: 600, h: 60, padX: 28 })
    y += 60 + 28

    // Text block (measured first so the poster gets the rest of the height)
    font(ctx, HEAD, 600, 56)
    const titleLines = e ? wrap(ctx, e.title, w, 3) : ['']
    const rows: { label: string; value: string; strong?: boolean }[] = e ? [
      { label: 'ปิดรับ', value: closeLine(e), strong: true },
      ...(e.benefit ? [{ label: 'รางวัล / สิ่งที่ได้', value: e.benefit }] : []),
      ...(e.eligibility ? [{ label: 'ผู้สมัคร', value: e.eligibility }] : []),
      ...(e.format || e.location
        ? [{ label: 'รูปแบบ', value: [e.format === 'online' ? 'ออนไลน์' : e.format === 'onsite' ? 'ออนไซต์' : e.format === 'hybrid' ? 'ไฮบริด' : null, e.location].filter(Boolean).join(' · ') }]
        : []),
    ].slice(0, 3) : ['ปิดรับ', 'รางวัล / สิ่งที่ได้', 'ผู้สมัคร'].map((label) => ({ label, value: '' }))
    const LW = 250
    font(ctx, BODY, 600, 32)
    const rowLines = rows.map((r) => e ? wrap(ctx, r.value, w - LW - 40, 2) : [''])
    const textH = 52 + 16 + titleLines.length * 70 + (!e || e.organizer ? 46 : 0) + 24 + rowLines.reduce((s, l) => s + l.length * 46 + 26, 0) + 24
    const footerH = 96
    const posterH = Math.max(300, Math.min(640, H - y - textH - footerH - 40))

    // Poster: blurred fill behind the whole poster so any aspect ratio looks intentional
    if (poster) {
      ctx.save()
      roundRect(ctx, M, y, w, posterH, 32)
      ctx.clip()
      ctx.filter = 'blur(28px)'
      drawCover(ctx, poster, M - 40, y - 40, w + 80, posterH + 80, 0)
      ctx.filter = 'none'
      ctx.fillStyle = 'rgba(10,37,88,0.35)'
      ctx.fillRect(M, y, w, posterH)
      ctx.restore()
      ctx.save()
      ctx.shadowColor = 'rgba(0,0,0,0.3)'
      ctx.shadowBlur = 30
      ctx.shadowOffsetY = 10
      const r = drawContain(ctx, poster, M + 24, y + 24, w - 48, posterH - 48, 16)
      ctx.restore()
      void r
    } else {
      ctx.save()
      roundRect(ctx, M, y, w, posterH, 32)
      ctx.clip()
      brandBackground(ctx, W, H)
      ctx.restore()
      font(ctx, HEAD, 600, 64)
      ctx.fillStyle = C.white
      const ls = e ? wrap(ctx, e.title, w - 120, 3) : []
      ls.forEach((l, i) => ctx.fillText(l, M + 60, y + posterH / 2 - (ls.length * 80) / 2 + 80 * (i + 1) - 18))
      if (!e) {
        ctx.save()
        ctx.textAlign = 'center'
        font(ctx, HEAD, 600, 150)
        ctx.fillStyle = 'rgba(255,255,255,0.26)'
        ctx.fillText(String(index).padStart(2, '0'), W / 2, y + posterH / 2 + 50)
        ctx.restore()
      }
    }
    y += posterH + 32

    // category + organizer
    pill(ctx, CATEGORIES[e?.category ?? 'competition'], M, y, { size: 26, bg: C.yellowSoft, fg: C.yellowInk, h: 52 })
    y += 52 + 16
    font(ctx, HEAD, 600, 56)
    ctx.fillStyle = C.navy
    titleLines.forEach((l, i) => ctx.fillText(l, M, y + 70 * (i + 1) - 14))
    y += titleLines.length * 70
    if (!e) {
      fillRound(ctx, M, y - 50, w * 0.75, 34, 12, C.line)
      fillRound(ctx, M, y + 12, w * 0.38, 20, 10, C.line)
      y += 46
    } else if (e.organizer) {
      font(ctx, BODY, 400, 30)
      ctx.fillStyle = C.muted
      ctx.fillText(fit(ctx, `โดย ${e.organizer}`, w), M, y + 36)
      y += 46
    }
    y += 24
    rows.forEach((r, i) => {
      const lines = rowLines[i]
      const rh = lines.length * 46 + 26
      if (i) {
        ctx.fillStyle = C.line
        ctx.fillRect(M, y, w, 2)
      }
      font(ctx, BODY, 400, 28)
      ctx.fillStyle = C.muted
      ctx.fillText(r.label, M, y + 46)
      font(ctx, BODY, 600, 32)
      ctx.fillStyle = r.strong ? C.red : C.navy
      lines.forEach((l, j) => ctx.fillText(l, M + LW, y + 46 * (j + 1)))
      y += rh
    })

    // footer
    const fy = H - footerH
    ctx.fillStyle = C.white
    ctx.fillRect(0, fy, W, footerH)
    font(ctx, HEAD, 600, 32)
    ctx.fillStyle = C.brand
    ctx.fillText(`สมัคร & ดูรายละเอียด → ${env.siteUrl.replace(/^https?:\/\//, '')}`, M, fy + 60)
    const logo = await publicImage('assets/logo-2026.png')
    const lh = 58
    const lw = (logo.width / logo.height) * lh
    ctx.drawImage(logo, W - M - lw, fy + (footerH - lh) / 2, lw, lh)
  })
}

// ------------------------------------------------------------------ closing slide

export async function renderOutro(): Promise<Buffer> {
  const qr = await qrImage(env.siteUrl)
  return canvasFor(async (ctx) => {
    const W = SLIDE.w
    brandBackground(ctx, W, SLIDE.h)
    await logoPill(ctx, 0, 110, 150, 'center')
    ctx.textAlign = 'center'
    font(ctx, HEAD, 600, 84)
    ctx.fillStyle = C.white
    ctx.fillText('ไม่พลาดงานไหนอีก', W / 2, 400)
    font(ctx, HEAD, 600, 84)
    ctx.fillStyle = C.yellow
    ctx.fillText('ทั้งงานแข่ง ทุน และทีม', W / 2, 500)
    ctx.textAlign = 'left'

    const items = ['รวมงานแข่ง & ทุนที่เปิดรับทั้งหมด อัปเดตทุกวัน', 'หาเพื่อนร่วมทีม & Co-Founder ข้ามคณะ', 'เชื่อม LINE รับแจ้งเตือนก่อนปิดรับ 3 วัน']
    let y = 580
    const bx = 150
    items.forEach((t) => {
      ctx.beginPath()
      ctx.arc(bx, y + 30, 22, 0, Math.PI * 2)
      ctx.fillStyle = C.yellow
      ctx.fill()
      ctx.strokeStyle = C.navy
      ctx.lineWidth = 5
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.beginPath()
      ctx.moveTo(bx - 10, y + 31)
      ctx.lineTo(bx - 3, y + 38)
      ctx.lineTo(bx + 11, y + 22)
      ctx.stroke()
      font(ctx, BODY, 600, 36)
      ctx.fillStyle = C.white
      ctx.fillText(fit(ctx, t, W - bx - 140), bx + 50, y + 43)
      y += 84
    })

    // QR card
    const Q = 260
    const cw = 760
    const cx = (W - cw) / 2
    const cy = 880
    fillRound(ctx, cx, cy, cw, Q + 60, 40, C.white)
    ctx.drawImage(qr, cx + 30, cy + 30, Q, Q)
    font(ctx, HEAD, 600, 44)
    ctx.fillStyle = C.navy
    ctx.fillText('สแกนเลย', cx + Q + 70, cy + 120)
    font(ctx, BODY, 600, 34)
    ctx.fillStyle = C.brand
    ctx.fillText(env.siteUrl.replace(/^https?:\/\//, ''), cx + Q + 70, cy + 180)
    font(ctx, BODY, 400, 28)
    ctx.fillStyle = C.muted
    ctx.fillText('หรือกดลิงก์ใน bio', cx + Q + 70, cy + 230)
  })
}
