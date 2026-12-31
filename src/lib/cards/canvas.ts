import 'server-only'
import path from 'node:path'
import { readFile } from 'node:fs/promises'
import { GlobalFonts, loadImage, type Image, type SKRSContext2D } from '@napi-rs/canvas'
import QRCode from 'qrcode'

// Image toolkit for share cards and IG slides. Skia (via @napi-rs/canvas) shapes Thai properly —
// next/og's Satori drops tone marks over upper vowels ("ที่" → "ที"), so it can't be used here.

export const C = {
  navy: '#10233F',
  navy2: '#0A2558',
  brand: '#0035AD',
  brandSoft: '#E8EEF9',
  orange: '#F97316',
  yellow: '#FFC726',
  yellowSoft: '#FFF6D6',
  yellowInk: '#6B4E00',
  red: '#B42318',
  redSoft: '#FDECEA',
  muted: '#64748B',
  line: '#D7E0EE',
  white: '#FFFFFF',
  bg: '#F4F7FC',
}

export const HEAD = 'Kanit'
export const BODY = 'Plex'
/** Looped Thai letters for lone initials: the loopless น/ป of Kanit and Plex read as Latin u/U. */
export const INITIAL = 'PlexLooped'

let fontsReady = false
/** Register the bundled Thai fonts once per process (assets/fonts, traced into the functions). */
export function registerFonts() {
  if (fontsReady) return
  const dir = path.join(process.cwd(), 'assets/fonts')
  GlobalFonts.registerFromPath(path.join(dir, 'Kanit-Medium.ttf'), HEAD)
  GlobalFonts.registerFromPath(path.join(dir, 'Kanit-SemiBold.ttf'), HEAD)
  GlobalFonts.registerFromPath(path.join(dir, 'IBMPlexSansThai-Regular.ttf'), BODY)
  GlobalFonts.registerFromPath(path.join(dir, 'IBMPlexSansThai-SemiBold.ttf'), BODY)
  GlobalFonts.registerFromPath(path.join(dir, 'IBMPlexSansThaiLooped-SemiBold.ttf'), INITIAL)
  GlobalFonts.registerFromPath(path.join(dir, 'Kanit-Black.ttf'), 'KanitBlack')
  fontsReady = true
}

export function font(ctx: SKRSContext2D, family: string, weight: number, size: number) {
  ctx.font = `${weight} ${size}px ${family}`
}

/** Emoji and invisible characters have no glyph in our fonts — drop them; collapse whitespace. */
export function clean(text: string | null | undefined): string {
  return (text || '')
    .replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}︎️​-‍⁠]/gu, '')
    .replace(/[ \t]+/g, ' ')
    .trim()
}

const segmenter = new Intl.Segmenter('th', { granularity: 'word' })

/**
 * Break text into lines that fit `maxWidth` (Thai has no spaces, so break on ICU word boundaries).
 * The last allowed line gets "…" when text is cut.
 */
export function wrap(ctx: SKRSContext2D, text: string, maxWidth: number, maxLines = Infinity): string[] {
  const lines: string[] = []
  for (const para of clean(text).split(/\n+/)) {
    let line = ''
    for (const { segment } of segmenter.segment(para.trim())) {
      const next = line + segment
      if (ctx.measureText(next).width <= maxWidth || !line.trim()) {
        line = next
        // A single word wider than the line (long URL, name): hard-break it by characters.
        while (ctx.measureText(line).width > maxWidth && line.length > 1) {
          let cut = line.length - 1
          while (cut > 1 && ctx.measureText(line.slice(0, cut)).width > maxWidth) cut--
          lines.push(line.slice(0, cut))
          line = line.slice(cut)
        }
        continue
      }
      lines.push(line.trimEnd())
      line = segment.trimStart()
    }
    if (line.trim()) lines.push(line.trimEnd())
  }
  if (lines.length <= maxLines) return lines
  const kept = lines.slice(0, maxLines)
  let last = kept[maxLines - 1]
  while (last && ctx.measureText(`${last}…`).width > maxWidth) last = Array.from(last).slice(0, -1).join('')
  kept[maxLines - 1] = `${last.trimEnd()}…`
  return kept
}

/** One line, shortened with "…" to fit. */
export function fit(ctx: SKRSContext2D, text: string, maxWidth: number): string {
  return wrap(ctx, text.replace(/\n+/g, ' '), maxWidth, 1)[0] ?? ''
}

export function roundRect(ctx: SKRSContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.arcTo(x + w, y, x + w, y + h, rr)
  ctx.arcTo(x + w, y + h, x, y + h, rr)
  ctx.arcTo(x, y + h, x, y, rr)
  ctx.arcTo(x, y, x + w, y, rr)
  ctx.closePath()
}

export function fillRound(ctx: SKRSContext2D, x: number, y: number, w: number, h: number, r: number, color: string) {
  roundRect(ctx, x, y, w, h, r)
  ctx.fillStyle = color
  ctx.fill()
}

/** Draw `img` to fill the box (cropping), clipped to rounded corners. `focusTop` keeps the top (posters). */
export function drawCover(ctx: SKRSContext2D, img: Image, x: number, y: number, w: number, h: number, r: number, focusTop = false) {
  const s = Math.max(w / img.width, h / img.height)
  const dw = img.width * s
  const dh = img.height * s
  ctx.save()
  roundRect(ctx, x, y, w, h, r)
  ctx.clip()
  ctx.drawImage(img, x + (w - dw) / 2, focusTop ? y : y + (h - dh) / 2, dw, dh)
  ctx.restore()
}

/** Draw `img` whole inside the box (letterboxed), centred. Returns the drawn rect. */
export function drawContain(ctx: SKRSContext2D, img: Image, x: number, y: number, w: number, h: number, r = 0) {
  const s = Math.min(w / img.width, h / img.height)
  const dw = img.width * s
  const dh = img.height * s
  const dx = x + (w - dw) / 2
  const dy = y + (h - dh) / 2
  ctx.save()
  if (r) {
    roundRect(ctx, dx, dy, dw, dh, r)
    ctx.clip()
  }
  ctx.drawImage(img, dx, dy, dw, dh)
  ctx.restore()
  return { x: dx, y: dy, w: dw, h: dh }
}

/** Circle avatar: photo, or the initial on a brand circle. */
export function drawAvatar(ctx: SKRSContext2D, img: Image | null, initial: string, cx: number, cy: number, r: number, ring = C.white) {
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, r + 8, 0, Math.PI * 2)
  ctx.fillStyle = ring
  ctx.fill()
  // hairline so a light photo doesn't melt into a white card
  ctx.beginPath()
  ctx.arc(cx, cy, r + 0.5, 0, Math.PI * 2)
  ctx.strokeStyle = C.line
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.clip()
  if (img) {
    const s = Math.max((2 * r) / img.width, (2 * r) / img.height)
    ctx.drawImage(img, cx - (img.width * s) / 2, cy - (img.height * s) / 2, img.width * s, img.height * s)
  } else {
    ctx.fillStyle = C.brand
    ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r)
    ctx.fillStyle = C.white
    font(ctx, INITIAL, 600, r * 0.9)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(initial || '?', cx, cy + r * 0.04)
  }
  ctx.restore()
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
}

/** Pill with text; returns its width. `y` is the pill's top. */
export function pill(
  ctx: SKRSContext2D,
  text: string,
  x: number,
  y: number,
  o: { size: number; bg: string; fg: string; family?: string; weight?: number; padX?: number; h?: number },
): number {
  font(ctx, o.family ?? BODY, o.weight ?? 600, o.size)
  const padX = o.padX ?? o.size * 0.75
  const h = o.h ?? o.size * 1.9
  const w = ctx.measureText(text).width + padX * 2
  fillRound(ctx, x, y, w, h, h / 2, o.bg)
  ctx.fillStyle = o.fg
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x + padX, y + h / 2 + o.size * 0.05)
  ctx.textBaseline = 'alphabetic'
  return w
}

/** Measure how many rows a set of pills takes at `maxWidth` (and draw them when `draw`). */
export function pillRows(
  ctx: SKRSContext2D,
  items: string[],
  x: number,
  y: number,
  maxWidth: number,
  o: { size: number; bg: string; fg: string; gap?: number; maxRows?: number },
  draw = true,
): number {
  const gap = o.gap ?? o.size * 0.5
  const h = o.size * 1.9
  let cx = x
  let row = 0
  for (const raw of items) {
    font(ctx, BODY, 600, o.size)
    const text = fit(ctx, raw, maxWidth - o.size * 1.5)
    const w = ctx.measureText(text).width + o.size * 1.5
    if (cx > x && cx + w > x + maxWidth) {
      row++
      cx = x
    }
    if (o.maxRows && row >= o.maxRows) {
      row = o.maxRows - 1
      break
    }
    if (draw) pill(ctx, text, cx, y + row * (h + gap), { size: o.size, bg: o.bg, fg: o.fg })
    cx += w + gap
  }
  return items.length ? (row + 1) * h + row * gap : 0
}

/** Brand gradient background with soft decorative circles. */
export function brandBackground(ctx: SKRSContext2D, w: number, h: number) {
  const g = ctx.createLinearGradient(0, 0, w, h)
  g.addColorStop(0, '#0B3FBF')
  g.addColorStop(0.55, C.brand)
  g.addColorStop(1, C.navy2)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  const blob = (cx: number, cy: number, r: number, color: string) => {
    const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
    rg.addColorStop(0, color)
    rg.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = rg
    ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r)
  }
  blob(w * 0.95, h * 0.04, Math.max(w, h) * 0.42, 'rgba(255,199,38,0.32)')
  blob(w * 0.02, h * 0.98, Math.max(w, h) * 0.45, 'rgba(249,115,22,0.26)')
  // fine dot grid
  ctx.fillStyle = 'rgba(255,255,255,0.07)'
  const step = Math.round(Math.min(w, h) / 22)
  for (let yy = step / 2; yy < h; yy += step) for (let xx = step / 2; xx < w; xx += step) ctx.fillRect(xx, yy, 3, 3)
}

// ------------------------------------------------------------------ images

const localCache = new Map<string, Promise<Image>>()
/** An image from /public (cached per process). */
export function publicImage(rel: string): Promise<Image> {
  let p = localCache.get(rel)
  if (!p) {
    p = readFile(path.join(process.cwd(), 'public', rel)).then((b) => loadImage(b))
    localCache.set(rel, p)
  }
  return p
}

const ALLOWED_HOSTS = [/\.supabase\.co$/, /^profile\.line-scdn\.net$/, /^obs\.line-scdn\.net$/, /^lh3\.googleusercontent\.com$/, /^s3\.siwatsystem\.com$/, /^www\.camphub\.in\.th$/, /^api\.dekport\.com$/, /^d112y698adiu2z\.cloudfront\.net$/]

/** A remote image (avatar, poster) — only from hosts we already trust, ≤ 6 MB, 5 s; null on any failure. */
export async function remoteImage(url: string | null | undefined): Promise<Image | null> {
  if (!url) return null
  try {
    const u = new URL(url)
    if (u.protocol !== 'https:' || !ALLOWED_HOSTS.some((h) => h.test(u.hostname))) return null
    const res = await fetch(u, { signal: AbortSignal.timeout(5000), redirect: 'error' })
    if (!res.ok) return null
    const len = Number(res.headers.get('content-length') || 0)
    if (len > 6 * 1024 * 1024) return null
    const buf = Buffer.from(await res.arrayBuffer())
    if (buf.length > 6 * 1024 * 1024) return null
    return await loadImage(buf)
  } catch {
    return null
  }
}

export async function qrImage(url: string, dark = C.navy): Promise<Image> {
  const buf = await QRCode.toBuffer(url, { margin: 1, width: 360, errorCorrectionLevel: 'M', color: { dark, light: '#FFFFFFFF' } })
  return loadImage(buf)
}

/** Short display form of a URL: "mahidolstartup.site/u/ab12…" */
export function displayUrl(url: string, max = 44): string {
  const s = url.replace(/^https?:\/\/(www\.)?/, '')
  return s.length > max ? `${s.slice(0, max - 1)}…` : s
}
