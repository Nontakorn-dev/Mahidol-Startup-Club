import { NextResponse } from 'next/server'
import { getViewer } from '@/lib/auth'
import { closingInWeek, parseSpan, parseWeek, renderWeeklySlide, weekOf, weeklyToday } from '@/lib/weekly'

export const runtime = 'nodejs'

/** GET /api/admin/weekly/slide?week=2027-01-11&weeks=1&n=0 — one slide of the weekly IG carousel (admins only). */
export async function GET(req: Request) {
  const viewer = await getViewer()
  if (viewer?.profile.role !== 'admin') return NextResponse.json({ ok: false }, { status: 404 })
  const sp = new URL(req.url).searchParams
  const week = weekOf(parseWeek(sp.get('week'), weeklyToday()), parseSpan(sp.get('weeks')))
  const n = Number(sp.get('n') ?? 0)
  if (!Number.isInteger(n) || n < 0) return NextResponse.json({ ok: false }, { status: 400 })
  const png = await renderWeeklySlide(n, await closingInWeek(week), week)
  if (!png) return NextResponse.json({ ok: false }, { status: 404 })
  const headers: Record<string, string> = { 'Content-Type': 'image/png', 'Cache-Control': 'private, no-store' }
  if (sp.get('download') === '1') headers['Content-Disposition'] = `attachment; filename="weekly-${week.monday}-${String(n + 1).padStart(2, '0')}.png"`
  return new NextResponse(new Uint8Array(png), { headers })
}
