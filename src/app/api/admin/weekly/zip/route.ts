import { NextResponse } from 'next/server'
import { getViewer } from '@/lib/auth'
import { todayBangkok } from '@/lib/format'
import { closingSoon, parseDays, renderWeeklySlide, slideCount } from '@/lib/weekly'
import { zip } from '@/lib/zip'

export const runtime = 'nodejs'
export const maxDuration = 60

/** GET /api/admin/weekly/zip?days=7 — every slide in order, as one .zip (admins only). */
export async function GET(req: Request) {
  const viewer = await getViewer()
  if (viewer?.profile.role !== 'admin') return NextResponse.json({ ok: false }, { status: 404 })
  const days = parseDays(new URL(req.url).searchParams.get('days'))
  const events = await closingSoon(days)
  const total = slideCount(events)
  const files: { name: string; data: Uint8Array }[] = []
  // A few at a time: each slide may fetch a poster.
  for (let i = 0; i < total; i += 4) {
    const batch = await Promise.all(Array.from({ length: Math.min(4, total - i) }, (_, j) => renderWeeklySlide(i + j, events, days)))
    batch.forEach((png, j) => png && files.push({ name: `${String(i + j + 1).padStart(2, '0')}.png`, data: png }))
  }
  return new NextResponse(new Uint8Array(zip(files)), {
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="mahidol-startup-weekly-${todayBangkok()}.zip"`,
      'Cache-Control': 'private, no-store',
    },
  })
}
