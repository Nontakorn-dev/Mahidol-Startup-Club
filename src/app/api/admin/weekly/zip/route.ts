import { NextResponse } from 'next/server'
import { getViewer } from '@/lib/auth'
import { closingInWeek, parseSpan, parseWeek, renderWeeklySlide, slideCount, weekOf, weeklyToday } from '@/lib/weekly'
import { zip } from '@/lib/zip'

export const runtime = 'nodejs'
export const maxDuration = 60

/** GET /api/admin/weekly/zip?week=2027-01-11&weeks=1 — every slide in order, as one .zip (admins only). */
export async function GET(req: Request) {
  const viewer = await getViewer()
  if (viewer?.profile.role !== 'admin') return NextResponse.json({ ok: false }, { status: 404 })
  const sp = new URL(req.url).searchParams
  const week = weekOf(parseWeek(sp.get('week'), weeklyToday()), parseSpan(sp.get('weeks')))
  const events = await closingInWeek(week)
  const total = slideCount(events)
  const files: { name: string; data: Uint8Array }[] = []
  // A few at a time: each slide may fetch a poster.
  for (let i = 0; i < total; i += 4) {
    const batch = await Promise.all(Array.from({ length: Math.min(4, total - i) }, (_, j) => renderWeeklySlide(i + j, events, week)))
    batch.forEach((png, j) => png && files.push({ name: `${String(i + j + 1).padStart(2, '0')}.png`, data: png }))
  }
  return new NextResponse(new Uint8Array(zip(files)), {
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="mahidol-startup-weekly-${week.monday}${week.weeks === 2 ? '-2w' : ''}.zip"`,
      'Cache-Control': 'private, no-store',
    },
  })
}
