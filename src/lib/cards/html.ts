import 'server-only'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { Renderer } from '@takumi-rs/core'
import { createCanvas } from '@napi-rs/canvas'
import QRCode from 'qrcode'
import { clean, registerFonts, remoteImage, wrap } from './canvas'

export const ink = '#0d1b39',
  blue = '#1046dc',
  paper = '#fffdf7',
  muted = '#475874'
export const fontFiles = [
  'Kanit-SemiBold',
  'Kanit-Black',
  'IBMPlexSansThai-Regular',
  'IBMPlexSansThai-SemiBold',
  'IBMPlexSansThaiLooped-SemiBold',
]
const asset = (file: string) => readFileSync(path.join(process.cwd(), file))
let engine: Promise<Renderer> | undefined
async function makeRenderer() {
  const renderer = new Renderer()
  for (const face of fontFiles) await renderer.registerFont(asset(`assets/fonts/${face}.ttf`))
  return renderer
}

// The native renderer reads inline HTML directly. All images are embedded, no remote resolver.
export async function png(html: string, { w, h }: { w: number; h: number }) {
  const renderer = await (engine ??= makeRenderer().catch((err) => {
    engine = undefined
    throw err
  }))
  return renderer.render(html, { width: w, height: h, format: 'png' })
}

export function esc(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}
export function page(w: number, h: number, content: string, bg = paper) {
  return `<main lang="th" style="position:relative;overflow:hidden;width:${w}px;height:${h}px;background:${bg};color:${ink}">${content}</main>`
}
const pos = (x: number, y: number, w: number, h: number) =>
  `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;box-sizing:border-box;`
export function box(x: number, y: number, w: number, h: number, css: string, children = '') {
  return `<div style="${pos(x, y, w, h)}${css}">${children}</div>`
}
export function img(src: string, x: number, y: number, w: number, h: number, css = '') {
  return `<img alt="" src="${esc(src)}" style="${pos(x, y, w, h)}${css}">`
}
export const vector = (svg: string) => 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64')
let mark: string
export function logo(x: number, y: number, w: number) {
  mark ??= 'data:image/png;base64,' + asset('public/assets/logo-2026.png').toString('base64')
  return img(mark, x, y, w, Math.round(w * 0.3))
}

export async function photo(url: string | null) {
  const src = await remoteImage(url)
  if (!src || !src.width || !src.height) return null
  const n = Math.min(src.width, src.height)
  const tile = createCanvas(600, 600)
  tile.getContext('2d').drawImage(src, (src.width - n) / 2, (src.height - n) / 2, n, n, 0, 0, 600, 600)
  return tile.toDataURL('image/png')
}

// Precompute Thai word breaks once so the editable HTML and exported PNG use identical lines.
type Face = 'Kanit' | 'Black' | 'Plex' | 'Looped'
const names = { Kanit: 'Kanit', Black: 'Kanit', Plex: 'IBM Plex Sans Thai', Looped: 'IBM Plex Sans Thai Looped' }
let measuring: ReturnType<ReturnType<typeof createCanvas>['getContext']> | undefined
function measure(size: number, face: Face, bold: boolean) {
  registerFonts()
  const ctx = (measuring ??= createCanvas(1, 1).getContext('2d'))
  ctx.font = `${bold ? 600 : 400} ${size}px ${face === 'Looped' ? 'PlexLooped' : face === 'Black' ? 'KanitBlack' : face}`
  return ctx
}
export function width(s: string, size: number, face: Face = 'Kanit') {
  return Math.ceil(measure(size, face, true).measureText(clean(s)).width)
}
export function lines(s: string, size: number, w: number, max: number, bold = false, face: Face = 'Plex') {
  return wrap(measure(size, face, bold), s, w * 0.96, max)
}
/** Like lines(), but never leaves one short word alone on the last line ("…เพื่อนดู / ไหม?"). */
export function balanced(s: string, size: number, w: number, max: number, bold = false, face: Face = 'Plex') {
  let best = lines(s, size, w, max, bold, face)
  if (best.length < 2) return best
  const lastWidth = (rows: string[]) => measure(size, face, bold).measureText(rows[rows.length - 1]).width
  for (let k = w - 30; k > w * 0.55 && lastWidth(best) < w * 0.45; k -= 30) {
    const next = lines(s, size, k, max, bold, face)
    if (next.length > best.length || (next[next.length - 1].endsWith('…') && !best[best.length - 1].endsWith('…'))) break
    best = next
  }
  return best
}
export function text(
  s: string,
  x: number,
  y: number,
  w: number,
  size: number,
  color = ink,
  face: Face = 'Kanit',
  center = false,
  min = size,
  bold = true,
) {
  const val = clean(s).replace(/\s+/g, ' ')
  while (size > min && width(val, size, face) > w * 0.97) size -= 2
  const clipped = wrap(measure(size, face, bold), val, w * 0.985, 1)[0] ?? ''
  const h = Math.ceil(size * 1.42)
  return box(
    x,
    y,
    w,
    h,
    `font-family:${names[face]};font-size:${size}px;font-weight:${face === 'Black' ? 900 : bold ? 600 : 400};line-height:${h}px;color:${color};white-space:nowrap;overflow:hidden;text-align:${center ? 'center' : 'left'};`,
    esc(clipped),
  )
}

export async function footer(url: string, cta: string, y: number) {
  const code = await QRCode.toDataURL(url, { width: 420, margin: 4, color: { dark: ink } })
  return (
    box(68, y, 944, 1, 'border-top:3px dashed #b9c2d4') +
    img(code, 765, y + 26, 221, 221, 'border-radius:22px') +
    logo(80, y + 42, 272) +
    text(cta, 80, y + 133, 675, 39, ink, 'Plex', false, 29) +
    text(new URL(url).host, 80, y + 189, 670, 30, blue)
  )
}

// A custom four-digit wordmark. The paths keep the metallic bevel identical on every host.
export function edition() {
  const two =
    'M3 77C4 26 37 3 96 3C151 3 183 25 183 68C183 106 159 121 125 137L76 159H183V207H4V167C4 143 21 125 48 111L101 86C119 77 123 73 123 63C123 52 113 47 96 47C75 47 64 56 63 77Z'
  const digits = `<path d="${two}"/><path transform="translate(195)" fill-rule="evenodd" d="M98 2C166 2 193 36 193 105S166 209 98 209S3 173 3 105S30 2 98 2ZM98 50C71 50 65 66 65 105S71 161 98 161S131 145 131 105S125 50 98 50Z"/><path transform="translate(398)" d="${two}"/><path transform="translate(592)" d="M0 5H183V49L97 207H26L115 56H0Z"/>`
  return vector(`<svg xmlns="http://www.w3.org/2000/svg" width="1640" height="480" viewBox="0 0 820 240"><defs>
   <linearGradient id="metal" x1="0" y1="0" x2=".18" y2="1"><stop stop-color="#b5daff"/><stop offset=".22" stop-color="white"/><stop offset=".45" stop-color="#a0c3fe"/><stop offset=".49" stop-color="#788bda"/><stop offset=".5" stop-color="#e3ddff"/><stop offset=".67" stop-color="white"/><stop offset=".89" stop-color="#a3d9ff"/><stop offset="1" stop-color="#efffff"/></linearGradient></defs>
   <g transform="translate(34 9) skewX(-8)" stroke-linejoin="round"><g transform="translate(0 10)" fill="#192f96" stroke="#99c6ff" stroke-width="3">${digits}</g><g fill="url(#metal)" stroke="white" stroke-width="3">${digits}</g></g></svg>`)
}

export function orbit(h: number, tint = '#164eeb') {
  const stars = [
    [98, 137, 28],
    [941, 109, 32],
    [205, h - 80, 17],
    [900, h - 75, 17],
    [637, 58, 11],
    [65, h * 0.65, 15],
    [790, h - 136, 26],
    [329, 85, 9],
  ]
  return vector(`<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="${h}">
    <defs><radialGradient id="sky" cx=".52" cy="1" r="1.04"><stop stop-color="#c3f8ff"/><stop offset=".38" stop-color="#679eff"/><stop offset=".78" stop-color="${tint}"/><stop offset="1" stop-color="#0b227d"/></radialGradient></defs>
    <rect width="1080" height="${h}" fill="url(#sky)"/>
    ${Array.from({ length: 6 }, (_, i) => `<ellipse cx="540" cy="${h * 0.53}" rx="${642 + i * 24}" ry="${155 + i * 21}" transform="rotate(-19 540 ${h * 0.53})" stroke="white" stroke-width="2" stroke-opacity="${(h === 754 ? 0.6 : 1) * (0.68 - 0.108 * i)}" fill="none"/>`).join('')}
    ${stars.map(([x, y, s], i) => `<path transform="translate(${x} ${y}) scale(${s / 20})" d="M0-24Q2-2 20 0Q2 2 0 24Q-2 2-20 0Q-2-2 0-24" fill="${i % 3 ? '#fff' : '#ffe46f'}"/>`).join('')}</svg>`)
}
