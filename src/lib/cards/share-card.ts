import 'server-only'
import { initialOf } from '@/lib/format'
import {
  box,
  text,
  logo,
  img,
  width,
  lines,
  balanced,
  ink,
  blue,
  paper,
  muted,
  page,
  png,
  photo,
  edition,
  footer,
  orbit,
  vector,
} from './html'

/** What a share card says. Built from a profile / team post / co-founder post in ./card-data. */
export type ShareCard = {
  /** Small caps on the card's band: "MEMBER CARD", "TEAM CARD"… */
  label: string
  kicker: string
  /** Posts: the "สถานะ" strip — closing tag (null = open, no date) and what is still missing. */
  status?: { closing: { live: string; dated: string; hot: boolean } | null; need: string } | null
  title: string
  subtitle?: string | null
  meta?: string | null
  /** The owner's profile photo, or an initial when there is none: a circle for people, a rounded square for teams/ideas. */
  avatar: { url: string | null; initial: string; square?: boolean }
  verified?: boolean
  highlight?: string | null
  facts?: { label: string; value: string }[]
  chipsLabel?: string
  chips?: string[]
  listLabel?: string
  list?: { title: string; sub?: string | null }[]
  /** Who posted it (posts only, never for anonymous posts). */
  byline?: string | null
  /** "My 2027 Goal" — shown on the 2027 Limited Edition template. */
  goal?: string | null
  url: string
  cta: string
}

export type CardFormat = 'story' | 'post' | 'og'
/** classic = the club's blue card · y2027 = START SOMETHING. 2027 Limited Edition (portrait only). */
export type CardTheme = 'classic' | 'y2027'
export const CARD_THEMES: CardTheme[] = ['classic', 'y2027']
export const CARD_SIZES: Record<CardFormat, { w: number; h: number }> = {
  story: { w: 1080, h: 1920 },
  post: { w: 1080, h: 1350 },
  og: { w: 1200, h: 630 },
}

function portrait(c: ShareCard, src: string | null, x: number, y: number, n: number) {
  const r = c.avatar.square ? '25%' : '50%'
  const badge = c.verified
    ? img(
        vector(
          `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><circle cx="40" cy="40" r="36" fill="#114be3" stroke="white" stroke-width="6"/><path d="M22 40l12 12 23-25" fill="none" stroke="white" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
        ),
        x + n * 0.7,
        y + n * 0.7,
        n * 0.32,
        n * 0.32,
      )
    : ''
  return (
    box(x - 9, y - 9, n + 18, n + 18, `border-radius:${r};background:${paper}`) +
    (src
      ? img(src, x, y, n, n, `border-radius:${r}`)
      : img(
          vector(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512">
        <defs><radialGradient id="pin" cx=".34" cy=".21" r=".81"><stop stop-color="#fffaad"/><stop offset=".65" stop-color="#ffce45"/><stop offset=".92" stop-color="#f49a17"/><stop offset="1" stop-color="#ffc834"/></radialGradient></defs>
        <rect width="512" height="512" rx="${c.avatar.square ? 128 : 256}" fill="url(#pin)"/>
        <path d="M71 161Q95 78 198 60" fill="none" stroke="white" stroke-opacity=".74" stroke-linecap="round" stroke-width="17"/>
        <path d="M377 281Q380 336 427 340Q380 343 377 399Q374 343 328 340Q374 336 377 281" fill="#fff9d0"/></svg>`),
          x,
          y,
          n,
          n,
        ) + text(initialOf(c.avatar.initial), x, y + n * 0.088, n, Math.round(n * 0.54), ink, 'Looped', true)) +
    badge
  )
}

/** "สถานะ : [อีก 3 วันปิดรับ] [ยังขาดคน]" in a soft capsule. Returns nothing for cards without a status. */
function statusStrip(c: ShareCard, format: CardFormat, x: number, y: number, h: number, max: number) {
  if (!c.status) return ''
  const { closing, need } = c.status
  const small = h < 54
  const size = small ? 24 : 28
  const pad = small ? 20 : 24
  // Countdown only on Stories (gone in a day); images that stay up name the date.
  const when = closing ? (format === 'story' ? closing.live : closing.dated) : 'เปิดรับอยู่'
  const fill = closing?.hot
    ? 'background:linear-gradient(180deg,#ff8a34,#ef5a0c);box-shadow:0 5px 12px rgba(214,84,12,.38)'
    : 'background:linear-gradient(180deg,#2f6bff,#1046dc);box-shadow:0 5px 12px rgba(16,70,220,.28)'
  const inner = h - 12
  const line = Math.ceil(size * 1.42)
  const top = (inner - line) / 2
  const label = 'สถานะ :'
  const labelW = width(label, size + 2, 'Plex') + 14
  const whenW = width(when, size) + pad * 2
  const needW = width(need, size) + pad * 2
  const total = Math.min(max, 26 + labelW + whenW + 14 + needW + 10)
  const at = 26 + labelW
  return box(
    x,
    y,
    total,
    h,
    `border-radius:${h / 2}px;background:#e6eaf3`,
    text(label, 26, (h - Math.ceil((size + 2) * 1.42)) / 2, labelW, size + 2, ink, 'Plex') +
      box(at, 6, whenW, inner, `border-radius:${inner / 2}px;${fill}`, text(when, 0, top, whenW, size, 'white', 'Kanit', true)) +
      box(
        at + whenW + 14,
        6,
        needW,
        inner,
        `border-radius:${inner / 2}px;background:#fff8e0;border:3px dashed #f5a800`,
        text(need, -3, top - 3, needW, size, '#8a5200', 'Kanit', true),
      ),
  )
}

function details(c: ShareCard, limited: boolean, post: boolean, space: number) {
  // Budget whole sections. Never split a chip, achievement or the QR footer.
  const goal = limited && c.goal
  const hasChips = Boolean(c.chips?.length)
  const gap = post ? 16 : 24
  const font = post ? 33 : 39
  const step = post ? 46 : 55
  let content = '',
    y = 0
  if (goal) {
    const copy = lines(goal, font, 837, 2, true)
    const h = (post ? 76 : 88) + step * copy.length
    content +=
      box(0, y, 928, h, 'background:#e5eeff;border-radius:30px') +
      text('MY 2027 GOAL', 37, y + 17, 840, post ? 24 : 28, blue)
    copy.forEach((s, i) => (content += text(s, 37, y + (post ? 56 : 63) + step * i, 855, font, ink, 'Plex')))
    y += h + gap
  }
  const reserved =
    (hasChips ? step + 64 + gap : 0) +
    (c.facts?.length ? step + 42 + gap : 0) +
    (c.byline ? 48 : 0) +
    (c.list?.length ? step + 44 : 0)
  if (c.highlight && space - y - reserved >= step + gap) {
    const rows = lines(c.highlight, font - 2, 861, Math.min(2, Math.floor((space - y - reserved - gap) / step)), true)
    content += box(0, y + 5, 9, rows.length * step - 10, 'border-radius:6px;background:#ffad18')
    rows.forEach((s, i) => (content += text(s, 30, y + i * step, 890, font - 2, blue, 'Plex')))
    y += rows.length * step + gap
  }
  if (hasChips) {
    content += text(c.chipsLabel || 'ทักษะ', 0, y, 925, post ? 26 : 31, muted, 'Plex')
    y += post ? 44 : 52
    let x = 0,
      row = 0
    const rows = !post && space - y - reserved > 135 ? 2 : 1
    const tags = c.chips!
    for (const [i, tag] of tags.entries()) {
      const w = Math.min(780, width(tag, font - 5, 'Plex') + 60)
      if (x + w + (i < tags.length - 1 ? 105 : 0) > 928) {
        if (++row === rows) {
          content += text(`+${tags.length - i}`, x, y + 3, 92, font - 4, blue)
          break
        }
        y += step + 24
        x = 0
      }
      content +=
        box(x, y, w, step + 12, `border-radius:55px;background:${ink}`) +
        text(tag, x + 14, y + 9, w - 28, font - 5, 'white', 'Plex', true)
      x += w + 13
    }
    y += step + 12 + gap
  }
  if (c.facts?.length && y + step + 42 <= space) {
    c.facts.slice(0, 2).forEach(({ label, value }, i) => {
      const x = i * 394
      content +=
        text(label, x, y, 375, post ? 26 : 31, muted, 'Plex') +
        text(value, x, y + (post ? 37 : 42), i ? 530 : 375, font, ink, 'Plex', false, 28)
    })
    y += step + 42 + gap
  }
  if (c.byline && y + 43 <= space) {
    content += text(c.byline, 0, y, 926, 30, muted, 'Plex', false, 24)
    y += 46
  }
  if (c.list?.length && y + step + 44 <= space) {
    content += text(c.listLabel || 'ผลงาน', 0, y, 920, 29, muted, 'Plex')
    y += 44
    for (const item of c.list.slice(0, 4)) {
      if (y + step > space) break
      content += text(item.title, 0, y, 926, font - 3, ink, 'Plex', false, 28)
      y += step
      if (item.sub && y + step * 2 <= space) {
        content += text(item.sub, 0, y - 6, 920, 29, muted, 'Plex', false, 25, false)
        y += 42
      }
    }
  }
  return content
}

export async function shareHtml(c: ShareCard, format: CardFormat, theme: CardTheme = 'classic') {
  const { w, h } = CARD_SIZES[format]
  const src = await photo(c.avatar.url)
  if (format === 'og') {
    return page(
      w,
      h,
      img(orbit(h), -628, 0, 1080, h) +
        portrait(c, src, 79, 176, 282) +
        logo(519, 65, 303) +
        text(c.kicker, 519, 225, 640, 38, blue, 'Plex') +
        text(c.title, 513, 293, 650, 76, ink, 'Kanit', false, 41) +
        balanced(c.subtitle || c.meta || c.highlight || '', 34, 598, 2)
          .map((s, i) => text(s, 519, 423 + i * 52, 627, 34, muted, 'Plex', false, 31, false))
          .join('') +
        statusStrip(c, format, 513, 540, 52, 650),
    )
  }
  const post = format === 'post',
    limited = theme === 'y2027'
  const header = post ? 329 : 553
  const n = post ? 166 : 246
  const end = post ? 1081 : 1527
  const label = c.label.split(' · ')[0]
  let html = img(orbit(header), 0, 0, w, header)
  if (limited) {
    html +=
      text('S T A R T   /   S O M E T H I N G', 0, post ? 22 : 100, w, post ? 26 : 33, 'white', 'Kanit', true) +
      img(edition(), post ? 214 : 106, post ? 73 : 169, post ? 652 : 868, post ? 191 : 254)
  } else {
    html +=
      text('MAHIDOL', 0, post ? 16 : 89, w, post ? 89 : 132, 'white', 'Kanit', true) +
      text('STARTUP CLUB', 0, post ? 111 : 224, w, post ? 89 : 130, 'white', 'Kanit', true)
  }
  html +=
    portrait(c, src, 78, header - n * 0.55, n) +
    text(label, 116 + n, header + 13, 887 - n, post ? 30 : 35, blue, 'Kanit', false, 24) +
    text(c.kicker, 116 + n, header + (post ? 54 : 65), 887 - n, post ? 35 : 44, ink, 'Plex', false, 29)
  html += statusStrip(c, format, 98 + n, header + (post ? 108 : 133), post ? 48 : 60, 1040 - 98 - n)
  let y = header + (c.status ? (post ? 158 : 197) : post ? 106 : 155)
  const titleSize = post ? 78 : 99
  // Long names go on two lines rather than shrinking to a whisper.
  const floor = post ? 58 : 72
  const oneLine = width(c.title, floor) <= 938 * 0.97
  if (oneLine) {
    html += text(c.title, 72, y, 938, titleSize, ink, 'Kanit', false, floor)
    y += Math.ceil(titleSize * 1.34)
  } else {
    const size = post ? 50 : 64
    if (c.status) y += post ? 6 : 10
    for (const line of balanced(c.title, size, 938, 2, true, 'Kanit')) {
      html += text(line, 72, y, 938, size, ink, 'Kanit', false, size - 4)
      y += Math.ceil(size * 1.3)
    }
    y += post ? 4 : 10
  }
  if (c.meta) {
    html += text(c.meta, 77, y, 925, post ? 30 : 35, muted, 'Plex', false, 26, false)
    y += post ? 49 : 60
  }
  const size = post ? 33 : 40
  // Who / what they are looking for matters more than a third line of description.
  const wideAsk = lines(c.highlight || '', post ? 31 : 37, 861, 2, true).length > 1
  for (const line of balanced(
    c.subtitle || '',
    size,
    919,
    c.goal && limited && c.list?.length ? (post ? 1 : 2) : post || !oneLine || wideAsk ? 2 : 3,
  )) {
    html += text(line, 77, y, 932, size, ink, 'Plex', false, size - 3, false)
    y += post ? 46 : 56
  }
  y += post ? 18 : 36
  const block = details(c, limited, post, end - y - 12)
  html += box(76, y, 930, end - y, '', block)
  return page(w, h, html + (await footer(c.url, c.cta, end)))
}

export async function renderShareCard(card: ShareCard, format: CardFormat, theme: CardTheme = 'classic') {
  return png(await shareHtml(card, format, theme), CARD_SIZES[format])
}
