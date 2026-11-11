import 'server-only'
import { createCanvas, type Image, type SKRSContext2D } from '@napi-rs/canvas'
import {
  BODY,
  C,
  HEAD,
  INITIAL,
  brandBackground,
  clean,
  drawAvatar,
  fillRound,
  fit,
  font,
  pill,
  pillRows,
  publicImage,
  qrImage,
  registerFonts,
  remoteImage,
  roundRect,
  wrap,
} from './canvas'

/** What a share card says. Built from a profile / team post / co-founder post in ./card-data. */
export type ShareCard = {
  /** Small caps on the card's band: "MEMBER CARD", "TEAM CARD"… */
  label: string
  kicker: string
  title: string
  subtitle?: string | null
  meta?: string | null
  /** Photo or initial in a circle (people) — or a rounded square with the initial (teams/ideas). */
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
  url: string
  cta: string
}

export type CardFormat = 'story' | 'post' | 'og'
export const CARD_SIZES: Record<CardFormat, { w: number; h: number }> = {
  story: { w: 1080, h: 1920 },
  post: { w: 1080, h: 1350 },
  og: { w: 1200, h: 630 },
}

type Assets = { avatar: Image | null; logo: Image; qr: Image }
type Budget = { listMax: number; subLines: number; chipRows: number; facts: boolean }

// Tried in order until the card fits. Achievements are what people share the card for, so
// the bio and skills shrink first.
const BUDGETS: Budget[] = [
  { listMax: 4, subLines: 3, chipRows: 2, facts: true },
  { listMax: 3, subLines: 3, chipRows: 2, facts: true },
  { listMax: 3, subLines: 2, chipRows: 1, facts: true },
  { listMax: 2, subLines: 2, chipRows: 1, facts: true },
  { listMax: 1, subLines: 2, chipRows: 1, facts: true },
  { listMax: 1, subLines: 1, chipRows: 1, facts: false },
]

export async function renderShareCard(card: ShareCard, format: CardFormat): Promise<Buffer> {
  registerFonts()
  const { w, h } = CARD_SIZES[format]
  const canvas = createCanvas(w, h)
  const ctx = canvas.getContext('2d')
  const [avatar, logo, qr] = await Promise.all([remoteImage(card.avatar.url), publicImage('assets/logo-2026.png'), qrImage(card.url)])
  const assets = { avatar, logo, qr }
  brandBackground(ctx, w, h)
  if (format === 'og') drawLandscape(ctx, card, assets, w, h)
  else drawPortrait(ctx, card, assets, w, h, format)
  return canvas.encode('png')
}

// ------------------------------------------------------------------ portrait (IG story / post)

function drawPortrait(ctx: SKRSContext2D, card: ShareCard, a: Assets, W: number, H: number, format: 'story' | 'post') {
  const story = format === 'story'
  // Story: keep clear of Instagram's top bar and reply box.
  const safeTop = story ? 150 : 48
  const safeBottom = story ? 180 : 48
  const X = 56
  const CW = W - 2 * X
  const P = 56
  const inner = CW - 2 * P
  const logoH = story ? 156 : 112
  const tagH = story ? 120 : 44
  const gapAround = story ? 40 : 22
  const room = H - safeTop - safeBottom - logoH - gapAround - 2 * P
  // On a story the tagline under the card is optional: content comes first.
  const tagRequired = !story

  // Keep everything at full size if it fits; otherwise shrink a little, then drop the least
  // important parts (see BUDGETS).
  let pick: { b: Budget; s: number; h: number; tag: boolean } | null = null
  search: for (const b of BUDGETS) {
    for (const s of [1, 0.93, 0.86]) {
      const h = content(ctx, card, a, 0, 0, inner / s, b, story, false)
      const withTag = h * s <= room - gapAround - tagH
      if (withTag || (!tagRequired && h * s <= room)) {
        pick = { b, s, h, tag: withTag }
        break search
      }
    }
  }
  if (!pick) {
    const b = BUDGETS[BUDGETS.length - 1]
    const s = Math.min(0.86, (room - (tagRequired ? gapAround + tagH : 0)) / content(ctx, card, a, 0, 0, inner / 0.86, b, story, false))
    pick = { b, s, h: content(ctx, card, a, 0, 0, inner / s, b, story, false), tag: tagRequired }
  }
  const cardH = pick.h * pick.s + 2 * P
  const total = logoH + gapAround + cardH + (pick.tag ? gapAround + tagH : 0)
  let y = safeTop + Math.max(0, (H - safeTop - safeBottom - total) / 2)

  // Logo, large and crisp, on a white pill (the logo is navy/orange — it needs a light ground)
  const lh = logoH - (story ? 44 : 32)
  const lw = (a.logo.width / a.logo.height) * lh
  const padX = story ? 56 : 44
  ctx.save()
  ctx.shadowColor = 'rgba(6, 20, 60, 0.3)'
  ctx.shadowBlur = 40
  ctx.shadowOffsetY = 12
  fillRound(ctx, (W - lw - 2 * padX) / 2, y, lw + 2 * padX, logoH, logoH / 2, C.white)
  ctx.restore()
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(a.logo, (W - lw) / 2, y + (logoH - lh) / 2, lw, lh)
  y += logoH + gapAround

  // Card
  ctx.save()
  ctx.shadowColor = 'rgba(6, 20, 60, 0.35)'
  ctx.shadowBlur = 60
  ctx.shadowOffsetY = 24
  fillRound(ctx, X, y, CW, cardH, 48, C.white)
  ctx.restore()
  ctx.save()
  roundRect(ctx, X, y, CW, cardH, 48)
  ctx.clip()
  ctx.translate(X + P, y + P)
  ctx.scale(pick.s, pick.s)
  content(ctx, card, a, 0, 0, inner / pick.s, pick.b, story, true, P / pick.s)
  ctx.restore()
  y += cardH + gapAround
  if (!pick.tag) return

  // Tagline under the card
  ctx.textAlign = 'center'
  ctx.fillStyle = C.white
  if (story) {
    font(ctx, HEAD, 600, 40)
    ctx.fillText('Hands-on Experience. Support, Connect.', W / 2, y + 44)
    font(ctx, BODY, 400, 30)
    ctx.fillStyle = 'rgba(255,255,255,0.8)'
    ctx.fillText('หาทีม · หางานแข่ง · หา Co-Founder ที่ mahidolstartup.site', W / 2, y + 96)
  } else {
    font(ctx, BODY, 400, 28)
    ctx.fillStyle = 'rgba(255,255,255,0.85)'
    ctx.fillText('Mahidol Startup Club · mahidolstartup.site', W / 2, y + 38)
  }
  ctx.textAlign = 'left'
}

/** Card body. Measures (draw=false) or draws (draw=true); returns its height. */
function content(ctx: SKRSContext2D, card: ShareCard, a: Assets, x: number, y0: number, w: number, b: Budget, story: boolean, draw: boolean, pad = 56): number {
  const A = story ? 200 : 156
  // Cover band across the top of the card; the avatar sits on its lower edge (like the profile page).
  const B = story ? 196 : 160
  const top = y0 - pad
  const ax = x + A / 2
  const ay = top + B
  if (draw) {
    const g = ctx.createLinearGradient(x - pad, top, x + w + pad, top + B)
    g.addColorStop(0, '#0B3FBF')
    g.addColorStop(1, C.navy2)
    ctx.fillStyle = g
    ctx.fillRect(x - pad, top, w + 2 * pad, B)
    ctx.save()
    ctx.beginPath()
    ctx.rect(x - pad, top, w + 2 * pad, B)
    ctx.clip()
    ctx.fillStyle = 'rgba(255,199,38,0.95)'
    ctx.beginPath()
    ctx.arc(x + w + pad - 20, top + B + 30, B * 0.72, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(249,115,22,0.95)'
    ctx.beginPath()
    ctx.arc(x + w + pad - B * 1.02, top + 6, B * 0.3, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.08)'
    for (let yy = top + 14; yy < top + B; yy += 26) for (let xx = x - pad + 14; xx < x + w * 0.62; xx += 26) ctx.fillRect(xx, yy, 3, 3)
    ctx.restore()

    // Club label + kicker on the band
    font(ctx, HEAD, 500, story ? 26 : 22)
    ctx.fillStyle = 'rgba(255,255,255,0.9)'
    ctx.fillText(card.label, x, top + (story ? 56 : 46))
    font(ctx, BODY, 600, story ? 28 : 25)
    const kicker = fit(ctx, card.kicker, w - A - 40)
    const kh = story ? 56 : 50
    pill(ctx, kicker, x + A + 28, top + B - kh - 18, { size: story ? 28 : 25, bg: C.white, fg: C.navy, h: kh })

    if (card.avatar.square) {
      const r = story ? 44 : 36
      fillRound(ctx, x - 8, ay - A / 2 - 8, A + 16, A + 16, r + 8, C.white)
      fillRound(ctx, x, ay - A / 2, A, A, r, C.brand)
      ctx.fillStyle = C.white
      font(ctx, INITIAL, 600, A * 0.5)
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(Array.from(clean(card.avatar.initial) || '?')[0], ax, ay + 4)
      ctx.textAlign = 'left'
      ctx.textBaseline = 'alphabetic'
    } else {
      drawAvatar(ctx, a.avatar, card.avatar.initial, ax, ay, A / 2 - 8, C.white)
    }
    if (card.verified) pill(ctx, 'Mahidol verified', x + A + 28, ay + 18, { size: story ? 25 : 22, bg: C.brandSoft, fg: C.brand, h: story ? 50 : 44 })
  }
  let y = ay + A / 2 + (story ? 34 : 26)

  // Title
  font(ctx, HEAD, 600, story ? 72 : 64)
  const titleLines = wrap(ctx, card.title, w, 2)
  const tl = story ? 88 : 78
  if (draw) {
    ctx.fillStyle = C.navy
    titleLines.forEach((l, i) => ctx.fillText(l, x, y + tl * (i + 1) - 16))
  }
  y += tl * titleLines.length

  if (card.subtitle) {
    font(ctx, BODY, 400, story ? 36 : 33)
    const lines = wrap(ctx, card.subtitle, w, b.subLines)
    const lh = story ? 56 : 50
    y += 10
    if (draw) {
      ctx.fillStyle = C.navy
      lines.forEach((l, i) => ctx.fillText(l, x, y + lh * (i + 1) - 14))
    }
    y += lh * lines.length
  }
  if (card.meta) {
    font(ctx, BODY, 400, 28)
    y += 8
    if (draw) {
      ctx.fillStyle = C.muted
      ctx.fillText(fit(ctx, card.meta, w), x, y + 34)
    }
    y += 44
  }

  if (card.highlight) {
    y += 26
    font(ctx, BODY, 600, 30)
    const lines = wrap(ctx, card.highlight, w - 56, 2)
    const bh = lines.length * 46 + 40
    if (draw) {
      fillRound(ctx, x, y, w, bh, 26, C.yellowSoft)
      ctx.fillStyle = C.orange
      roundRect(ctx, x, y, 10, bh, 5)
      ctx.fill()
      ctx.fillStyle = C.yellowInk
      lines.forEach((l, i) => ctx.fillText(l, x + 36, y + 20 + 46 * (i + 1) - 12))
    }
    y += bh
  }

  if (b.facts && card.facts?.length) {
    y += 26
    const cols = Math.min(2, card.facts.length)
    const gap = 20
    const cw = (w - gap * (cols - 1)) / cols
    let rowH = 0
    card.facts.slice(0, 4).forEach((f, i) => {
      const col = i % cols
      if (col === 0 && i > 0) {
        y += rowH + gap
        rowH = 0
      }
      font(ctx, HEAD, 500, 32)
      const vl = wrap(ctx, f.value, cw - 44, 2)
      const bh = 22 + 34 + vl.length * 44 + 18
      rowH = Math.max(rowH, bh)
      if (draw) {
        fillRound(ctx, x + col * (cw + gap), y, cw, bh, 24, C.bg)
        font(ctx, BODY, 400, 24)
        ctx.fillStyle = C.muted
        ctx.fillText(fit(ctx, f.label, cw - 44), x + col * (cw + gap) + 22, y + 22 + 26)
        font(ctx, HEAD, 500, 32)
        ctx.fillStyle = C.navy
        vl.forEach((l, j) => ctx.fillText(l, x + col * (cw + gap) + 22, y + 22 + 34 + 44 * (j + 1) - 10))
      }
    })
    y += rowH
  }

  if (card.chips?.length) {
    y += 34
    if (card.chipsLabel) {
      if (draw) {
        font(ctx, HEAD, 500, 28)
        ctx.fillStyle = C.muted
        ctx.fillText(card.chipsLabel, x, y + 30)
      }
      y += 48
    }
    y += pillRows(ctx, card.chips, x, y, w, { size: 28, bg: C.brandSoft, fg: C.brand, maxRows: b.chipRows }, draw)
  }

  const list = (card.list || []).slice(0, b.listMax)
  if (list.length) {
    y += 34
    if (card.listLabel) {
      if (draw) {
        font(ctx, HEAD, 500, 28)
        ctx.fillStyle = C.muted
        ctx.fillText(card.listLabel, x, y + 30)
      }
      y += 52
    }
    list.forEach((item, i) => {
      if (i) y += 18
      font(ctx, BODY, 600, 30)
      const tl2 = wrap(ctx, item.title, w - 64, 2)
      const ih = tl2.length * 44 + (item.sub ? 38 : 0)
      if (draw) {
        ctx.beginPath()
        ctx.arc(x + 18, y + 24, 18, 0, Math.PI * 2)
        ctx.fillStyle = C.yellow
        ctx.fill()
        // check mark
        ctx.strokeStyle = C.navy
        ctx.lineWidth = 4
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.beginPath()
        ctx.moveTo(x + 10, y + 25)
        ctx.lineTo(x + 16, y + 31)
        ctx.lineTo(x + 27, y + 18)
        ctx.stroke()
        ctx.fillStyle = C.navy
        font(ctx, BODY, 600, 30)
        tl2.forEach((l, j) => ctx.fillText(l, x + 56, y + 44 * (j + 1) - 10))
        if (item.sub) {
          font(ctx, BODY, 400, 25)
          ctx.fillStyle = C.muted
          ctx.fillText(fit(ctx, item.sub, w - 64), x + 56, y + tl2.length * 44 + 30)
        }
      }
      y += ih
    })
  }

  // Footer: QR + call to action
  y += 40
  if (draw) {
    ctx.fillStyle = C.line
    ctx.fillRect(x, y, w, 2)
  }
  y += 36
  const Q = story ? 176 : 150
  if (draw) {
    fillRound(ctx, x, y, Q, Q, 20, C.white)
    ctx.strokeStyle = C.line
    ctx.lineWidth = 2
    roundRect(ctx, x, y, Q, Q, 20)
    ctx.stroke()
    ctx.drawImage(a.qr, x + 10, y + 10, Q - 20, Q - 20)
    const tx = x + Q + 32
    const tw = w - Q - 32
    const lines: { text: string; f: [string, number, number]; color: string }[] = [
      { text: card.cta, f: [HEAD, 600, story ? 36 : 32], color: C.navy },
      { text: siteHost(card.url), f: [BODY, 600, 26], color: C.brand },
      ...(card.byline ? [{ text: card.byline, f: [BODY, 400, 24] as [string, number, number], color: C.muted }] : []),
    ]
    const lh = [story ? 52 : 46, 40, 36]
    const blockH = lines.reduce((s, _, i) => s + lh[i], 0)
    let ty = y + (Q - blockH) / 2
    lines.forEach((l, i) => {
      font(ctx, ...l.f)
      ctx.fillStyle = l.color
      ty += lh[i]
      ctx.fillText(fit(ctx, l.text, tw), tx, ty - 10)
    })
  }
  y += Q
  return y - y0
}

// ------------------------------------------------------------------ landscape (link preview in LINE / Facebook)

function drawLandscape(ctx: SKRSContext2D, card: ShareCard, a: Assets, W: number, H: number) {
  const M = 36
  fillRound(ctx, M, M, W - 2 * M, H - 2 * M, 40, C.white)
  const A = 236
  const ax = M + 64
  const ay = (H - A) / 2 - 10
  if (card.avatar.square) {
    fillRound(ctx, ax, ay, A, A, 48, C.brand)
    ctx.fillStyle = C.white
    font(ctx, INITIAL, 600, A * 0.5)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(Array.from(clean(card.avatar.initial) || '?')[0], ax + A / 2, ay + A / 2 + 4)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
  } else {
    drawAvatar(ctx, a.avatar, card.avatar.initial, ax + A / 2, ay + A / 2, A / 2 - 8, C.brandSoft)
  }

  const x = ax + A + 56
  const w = W - M - 56 - x
  let y = M + 56
  font(ctx, BODY, 600, 24)
  pill(ctx, fit(ctx, card.kicker, w - 40), x, y, { size: 24, bg: C.yellowSoft, fg: C.yellowInk, h: 46 })
  y += 46 + 20
  font(ctx, HEAD, 600, 54)
  const tl = wrap(ctx, card.title, w, 2)
  ctx.fillStyle = C.navy
  tl.forEach((l, i) => ctx.fillText(l, x, y + 64 * (i + 1) - 12))
  y += 64 * tl.length
  const sub = card.subtitle || card.highlight
  if (sub) {
    font(ctx, BODY, 400, 28)
    const sl = wrap(ctx, sub, w, tl.length > 1 ? 2 : 3)
    ctx.fillStyle = C.navy
    sl.forEach((l, i) => ctx.fillText(l, x, y + 8 + 42 * (i + 1) - 10))
    y += 8 + 42 * sl.length
  }
  if (card.chips?.length) pillRows(ctx, card.chips, x, Math.min(y + 22, H - M - 140), w, { size: 22, bg: C.brandSoft, fg: C.brand, maxRows: 1 })

  const lh = 64
  const lw = (a.logo.width / a.logo.height) * lh
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(a.logo, W - M - 44 - lw, H - M - 30 - lh, lw, lh)
  font(ctx, BODY, 600, 24)
  ctx.fillStyle = C.brand
  ctx.fillText(siteHost(card.url), x, H - M - 48)
}

/** "mahidolstartup.site" — the QR carries the full link; a raw UUID path only looks noisy. */
function siteHost(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, '')
  } catch {
    return url
  }
}
