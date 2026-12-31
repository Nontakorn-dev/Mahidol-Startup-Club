import { NextResponse } from 'next/server'
import { getViewer } from '@/lib/auth'
import { canOpen } from '@/lib/features'
import { bump } from '@/lib/metrics'
import { parseDraw } from '@/lib/fortune'
import { FORTUNE_SIZES, renderFortuneCard, renderFortuneCover, type FortuneFormat } from '@/lib/cards/fortune-card'

export const runtime = 'nodejs'

/**
 * GET /api/fortune/card/{type}?format=story|og[&with={second type}][&pair={partner}][&download=1] — the Founder Fortune result card (PNG).
 * Never kept in a shared (CDN) cache — every request checks the release first, so the emergency off
 * switch takes hold within seconds. A picture never changes: the last ones drawn stay in memory (the
 * combinations run into the hundreds), and browsers revalidate (ETag → 304).
 */
const RENDER_VERSION = 'fortune-v10'
const KEEP = 60
const drawn = new Map<string, Promise<Buffer>>()

export async function GET(req: Request, ctx: RouteContext<'/api/fortune/card/[type]'>) {
  const { type } = await ctx.params
  const viewer = await getViewer()
  if (!(await canOpen('fortune', viewer))) return notFound()
  const sp = new URL(req.url).searchParams
  const format = (sp.get('format') || 'story') as FortuneFormat
  if (!Object.hasOwn(FORTUNE_SIZES, format)) return notFound()
  const draw = parseDraw(type, sp.get('with'), sp.get('pair'))
  // /api/fortune/card/all?format=og — the link preview of /fortune itself
  if (!draw && !(type === 'all' && format === 'og')) return notFound()
  const download = sp.get('download') === '1'
  if (download) bump('fortune.card.download', viewer)
  const id = `${draw ? [draw.main, draw.second ?? 'one', draw.partner].join('-') : 'all'}-${format}`
  const headers: Record<string, string> = { 'Content-Type': 'image/png', 'Cache-Control': 'private, no-cache', ETag: `"${RENDER_VERSION}-${id}"` }
  if (download) headers['Content-Disposition'] = `attachment; filename="founder-fortune-2027-${draw?.main ?? 'all'}.png"`
  if (req.headers.get('if-none-match') === headers.ETag) return new NextResponse(null, { status: 304, headers })
  let job = drawn.get(id)
  if (!job) {
    job = draw ? renderFortuneCard(draw.main, format, draw) : renderFortuneCover()
    if (drawn.size >= KEEP) drawn.delete(drawn.keys().next().value!)
    drawn.set(id, job)
    job.catch(() => drawn.delete(id))
  }
  const png = await job
  return new NextResponse(new Uint8Array(png), { headers })
}

function notFound() {
  return NextResponse.json({ ok: false }, { status: 404 })
}
