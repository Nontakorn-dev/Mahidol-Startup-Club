import 'server-only'
import QRCode from 'qrcode'
import { wrapFortune } from './fortune-wrap'
import { FORTUNES, fortuneArt, fortuneGlyph, fortuneOf, numeralLift, parseDraw, thaiNumber, type FortuneDraw, type FortuneKey } from '@/lib/fortune'
import { env } from '@/lib/env'
import { box, img, logo, page, png, text, vector, width } from './html'

export type FortuneFormat = 'story' | 'og'
export const FORTUNE_SIZES: Record<FortuneFormat, { w: number; h: number }> = {
  story: { w: 1080, h: 1920 },
  og: { w: 1200, h: 630 },
}

const NAVY = '#0D1F3F'
const CREAM = '#FFF9EC'

/** A slip of paper with scooped corners and a thin navy line inside them. */
function ticket(w: number, h: number, r = 34) {
  const shape = (x: number, y: number, x2: number, y2: number) =>
    `M${x + r} ${y}H${x2 - r}A${r} ${r} 0 0 0 ${x2} ${y + r}V${y2 - r}A${r} ${r} 0 0 0 ${x2 - r} ${y2}H${x + r}A${r} ${r} 0 0 0 ${x} ${y2 - r}V${y + r}A${r} ${r} 0 0 0 ${x + r} ${y}Z`
  return vector(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><path d="${shape(0, 0, w, h)}" fill="${CREAM}"/><path d="${shape(26, 26, w - 26, h - 26)}" fill="none" stroke="${NAVY}" stroke-width="4"/></svg>`,
  )
}
const rule = (x: number, y: number, w: number) => box(x, y, w, 3, `background:${NAVY}`)
const solid = (x: number, y: number, w: number, h: number, color: string) => box(x, y, w, h, `background:${color}`)

/** The biggest size (≤ max) at which `s` fits `w`. */
function fit(s: string, w: number, max: number, min: number, face: 'Black' | 'Plex' = 'Black') {
  let size = max
  while (size > min && width(s, size, face) > w * 0.96) size -= 2
  return size
}
/** One line of text centred on `mid` (its box is 1.42 × the size). */
function line(s: string, x: number, mid: number, w: number, size: number, color: string, face: 'Black' | 'Plex', center = false) {
  return text(s, x, Math.round(mid - (size * 1.42) / 2), w, size, color, face, center)
}

function numberTile(x: number, y: number, w: number, h: number, key: FortuneKey) {
  const f = fortuneOf(key)!
  const n = thaiNumber(f.stick)
  const size = fit(n, w * 0.92, Math.round(h * 0.96), 100)
  return solid(x, y, w, h, f.color) + line(n, x, y + h / 2 - numeralLift(f.stick) * size, w, size, f.ink, 'Black', true) + line('ใบที่', x + 24, y + 42, 120, 38, f.ink, 'Black')
}

/** Keep the entire description on the card, with one font size across its lines. */
function descriptionLines(copy: string, x: number, mid: number, w: number, size: number, center = false) {
  // Use the same usable width as text() so a wrapped line is never shortened again.
  const rows = wrapFortune(copy, w * 0.985, (row) => width(row, size, 'Plex'))
  const step = Math.ceil(size * 1.32)
  return rows.map((row, i) => line(row, x, mid + (i - (rows.length - 1) / 2) * step, w, size, NAVY, 'Plex', center)).join('')
}

export async function fortuneHtml(key: FortuneKey, format: FortuneFormat, draw: FortuneDraw = parseDraw(key)!) {
  const f = fortuneOf(key)!
  const partner = fortuneOf(draw.partner)!
  const second = draw.second ? fortuneOf(draw.second)! : null
  const { w, h } = FORTUNE_SIZES[format]
  const th = second ? `${f.th} + ${second.th}` : f.th

  if (format === 'og')
    return page(
      w,
      h,
      img(ticket(1080, 510), 60, 60, 1080, 510) +
        numberTile(118, 118, 394, 394, key) +
        line(f.name, 552, 158, 540, fit(f.name, 540, 94, 60), NAVY, 'Black') +
        line(th, 552, 234, 540, fit(th, 540, 42, 26), NAVY, 'Black') +
        descriptionLines(f.tagline, 552, 326, 540, 28) +
        rule(552, 392, 530) +
        img(vector(fortuneArt(partner.key, 100, 0)), 552, 412, 100, 100) +
        line('คู่หูเสริมดวง', 674, 434, 300, 28, NAVY, 'Plex') +
        line(partner.name, 674, 484, 410, 48, NAVY, 'Black'),
      f.color,
    )

  const x = 156
  const inner = 768
  // Two lines break before "และ…" / "แล้ว…", where the sentence itself pauses.
  const mission = width(f.mission, 39, 'Black') > inner * 0.96 ? f.mission.split(/ (?=และ|แล้ว)/) : [f.mission]
  const tails = /[gy]/.test(f.name) // Strategist, Visionary: leave room under the name
  const code = await QRCode.toDataURL(`${env.siteUrl}/fortune`, { width: 392, margin: 0, color: { dark: NAVY, light: CREAM } })
  return page(
    w,
    h,
    img(ticket(900, 1620), 90, 190, 900, 1620) +
      numberTile(x, 256, 374, 332, key) +
      solid(550, 256, 374, 332, NAVY) +
      img(vector(fortuneGlyph(key, 560)), 597, 282, 280, 280) +
      (second ? img(vector(fortuneArt(second.key, 176, 0)), 836, 500, 88, 88) : '') +
      line(f.name, x - 10, tails ? 682 : 688, inner + 20, fit(f.name, inner + 16, tails ? 122 : 133, 90), NAVY, 'Black', true) +
      line(th, x, 796, inner, fit(th, inner, 56, 36), NAVY, 'Black', true) +
      descriptionLines(f.tagline, x, 953, inner, key === 'visionary' ? 38 : 42, true) +
      rule(x, 1080, inner) +
      img(vector(fortuneArt(partner.key, 360, 0)), x, 1122, 180, 180) +
      line('คู่หูเสริมดวง', 368, 1140, 550, 36, NAVY, 'Plex') +
      line(partner.name, 368, 1210, 556, fit(partner.name, 556, 68, 48), NAVY, 'Black') +
      line(partner.th, 368, 1286, 550, 38, NAVY, 'Plex') +
      rule(x, 1340, inner) +
      line('ภารกิจปี 2027', x, 1390, 500, 35, NAVY, 'Plex') +
      mission.map((s, i) => line(s, x, 1451 + i * 54, inner, 39, NAVY, 'Black')).join('') +
      line('สแกนเขย่าใบของคุณ', x, 1590, 550, 41, NAVY, 'Black') +
      line(`${new URL(env.siteUrl).host}/fortune`, x, 1637, 550, 30, NAVY, 'Plex') +
      logo(150, 1676, 236) +
      img(code, 728, 1566, 178, 178) +
      line('เซียมซีสตาร์ตอัป 2027 เล่นเพื่อความสนุก', 0, 1861, w, 34, f.ink, 'Plex', true),
    f.color,
  )
}

export async function renderFortuneCard(key: FortuneKey, format: FortuneFormat, draw?: FortuneDraw) {
  return png(await fortuneHtml(key, format, draw), FORTUNE_SIZES[format])
}

/** Link preview of /fortune itself: the eight types on one slip. */
export async function renderFortuneCover() {
  const { w, h } = FORTUNE_SIZES.og
  return png(
    page(
      w,
      h,
      img(ticket(1080, 510), 60, 60, 1080, 510) +
        line('เซียมซีหาคู่หู', 118, 172, 480, 72, NAVY, 'Black') +
        line('2027', 114, 268, 440, 118, '#1650DC', 'Black') +
        line('คุณเป็น Founder สายไหน', 118, 372, 460, 34, NAVY, 'Plex') +
        line('แล้วใครคือคู่หูของคุณ', 118, 416, 460, 34, NAVY, 'Plex') +
        logo(112, 444, 236) +
        FORTUNES.map((f, i) => img(vector(fortuneArt(f.key, 236, 0)), 598 + (i % 4) * 124, 196 + Math.floor(i / 4) * 124, 118, 118)).join(''),
      '#1650DC',
    ),
    FORTUNE_SIZES.og,
  )
}
