import { createHash } from 'node:crypto'
import { NextResponse } from 'next/server'
import { getViewer } from '@/lib/auth'
import { canSee } from '@/lib/features'
import { bump } from '@/lib/metrics'
import { cardThemeAt } from '@/lib/constants'
import { releaseNow } from '@/lib/release-logic'
import { CARD_KINDS, loadCard, type CardKind } from '@/lib/cards/card-data'
import { CARD_SIZES, renderShareCard, type CardFormat } from '@/lib/cards/share-card'

export const runtime = 'nodejs'

/**
 * GET /api/cards/{profile|team|cofounder|seeker}/{id}?format=story|post|og[&download=1]
 * A PNG share card: IG Story (1080×1920), IG post (1080×1350) or link preview (1200×630).
 * Hidden (404) for everyone but previewing admins until the `cards` feature is released.
 *
 * Never kept in a shared (CDN) cache: every request checks the release first, so the emergency
 * off switch takes hold within seconds. Browsers keep the image and revalidate it (ETag of the card
 * data → 304 without drawing it again).
 */
const RENDER_VERSION = 'card-v4'

export async function GET(req: Request, ctx: RouteContext<'/api/cards/[kind]/[id]'>) {
  const { kind, id } = await ctx.params
  const viewer = await getViewer()
  if (!(await canSee('cards', viewer)) || !CARD_KINDS.includes(kind as CardKind)) return notFound()
  const sp = new URL(req.url).searchParams
  const format = (sp.get('format') || 'story') as CardFormat
  if (!Object.hasOwn(CARD_SIZES, format)) return notFound()
  // The date picks the template (2027 Limited Edition through January, then classic) — not the request.
  // Link previews have a single design.
  const theme = format === 'og' ? 'classic' : cardThemeAt(releaseNow())

  const loaded = await loadCard(kind as CardKind, id, viewer?.userId ?? null)
  if (!loaded) return notFound()
  if (format !== 'og') bump(sp.get('download') === '1' ? `cards.download.${kind}` : `cards.made.${kind}.${theme}`, viewer)
  const etag = `"${createHash('sha1').update(JSON.stringify([RENDER_VERSION, kind, format, theme, loaded.card])).digest('base64url')}"`
  const headers: Record<string, string> = { 'Content-Type': 'image/png', 'Cache-Control': 'private, no-cache', ETag: etag }
  if (sp.get('download') === '1') headers['Content-Disposition'] = `attachment; filename="mahidol-startup-${kind}-${theme === 'y2027' ? '2027-' : ''}${format}.png"`
  if (req.headers.get('if-none-match') === etag) return new NextResponse(null, { status: 304, headers })
  const png = await renderShareCard(loaded.card, format, theme)
  return new NextResponse(new Uint8Array(png), { headers })
}

function notFound() {
  return NextResponse.json({ ok: false }, { status: 404 })
}
