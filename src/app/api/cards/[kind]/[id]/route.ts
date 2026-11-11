import { NextResponse } from 'next/server'
import { getViewer } from '@/lib/auth'
import { canSee, isLaunched } from '@/lib/features'
import { CARD_KINDS, loadCard, type CardKind } from '@/lib/cards/card-data'
import { CARD_SIZES, renderShareCard, type CardFormat } from '@/lib/cards/share-card'

export const runtime = 'nodejs'

/**
 * GET /api/cards/{profile|team|cofounder}/{id}?format=story|post|og[&download=1]
 * A PNG share card: IG Story (1080×1920), IG post (1080×1350) or link preview (1200×630).
 */
export async function GET(req: Request, ctx: RouteContext<'/api/cards/[kind]/[id]'>) {
  const { kind, id } = await ctx.params
  const viewer = await getViewer()
  if (!canSee('cards', viewer) || !CARD_KINDS.includes(kind as CardKind)) return notFound()
  const sp = new URL(req.url).searchParams
  const format = (sp.get('format') || 'story') as CardFormat
  if (!(format in CARD_SIZES)) return notFound()

  const loaded = await loadCard(kind as CardKind, id, viewer?.userId ?? null)
  if (!loaded) return notFound()
  const png = await renderShareCard(loaded.card, format)
  // The owner's own card has their full name, and before launch only admins may see cards:
  // neither may land in the shared CDN cache.
  const personal = kind === 'profile' && viewer?.userId === id
  const shared = isLaunched('cards') && !personal
  const headers: Record<string, string> = {
    'Content-Type': 'image/png',
    'Cache-Control': shared ? 'public, max-age=300, s-maxage=900, stale-while-revalidate=86400' : 'private, no-store',
  }
  if (sp.get('download') === '1') headers['Content-Disposition'] = `attachment; filename="mahidol-startup-${kind}-${format}.png"`
  return new NextResponse(new Uint8Array(png), { headers })
}

function notFound() {
  return NextResponse.json({ ok: false }, { status: 404 })
}
