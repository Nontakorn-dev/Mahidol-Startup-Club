import { NextResponse } from 'next/server'
import { getViewer } from '@/lib/auth'
import { isLaunched } from '@/lib/features'
import { CLIENT_METRIC, bump } from '@/lib/metrics'

/** POST /api/metrics {m} — anonymous campaign counters for share buttons / CTAs (allow-listed names only). */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { m?: unknown } | null
  const m = typeof body?.m === 'string' ? body.m : ''
  if (!CLIENT_METRIC.test(m)) return new NextResponse(null, { status: 204 })
  const live = await Promise.all((['campaign', 'cards', 'fortune'] as const).map((f) => isLaunched(f)))
  if (live.some(Boolean)) bump(m, await getViewer())
  return new NextResponse(null, { status: 204 })
}
