import { NextResponse } from 'next/server'
import { getViewer } from '@/lib/auth'
import { closingSoon, parseDays, renderWeeklySlide } from '@/lib/weekly'

export const runtime = 'nodejs'

/** GET /api/admin/weekly/slide?days=7&n=0 — one slide of the weekly IG carousel (admins only). */
export async function GET(req: Request) {
  const viewer = await getViewer()
  if (viewer?.profile.role !== 'admin') return NextResponse.json({ ok: false }, { status: 404 })
  const sp = new URL(req.url).searchParams
  const days = parseDays(sp.get('days'))
  const n = Number(sp.get('n') ?? 0)
  if (!Number.isInteger(n) || n < 0) return NextResponse.json({ ok: false }, { status: 400 })
  const png = await renderWeeklySlide(n, await closingSoon(days), days)
  if (!png) return NextResponse.json({ ok: false }, { status: 404 })
  const headers: Record<string, string> = { 'Content-Type': 'image/png', 'Cache-Control': 'private, no-store' }
  if (sp.get('download') === '1') headers['Content-Disposition'] = `attachment; filename="weekly-${String(n).padStart(2, '0')}.png"`
  return new NextResponse(new Uint8Array(png), { headers })
}
