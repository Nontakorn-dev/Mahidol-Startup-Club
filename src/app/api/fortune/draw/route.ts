import { NextResponse } from 'next/server'
import { randomInt } from 'node:crypto'
import { getViewer } from '@/lib/auth'
import { canOpen } from '@/lib/features'
import { bump } from '@/lib/metrics'
import { drawPartner, validAnswers } from '@/lib/fortune-quiz'

/**
 * POST /api/fortune/draw { answers } — shake the cylinder: the person's type(s) come from their quiz
 * answers, and a partner is drawn at random among the types that suit them. Nothing is stored; only
 * the campaign counters (day × type) go up.
 */
export async function POST(req: Request) {
  const viewer = await getViewer()
  if (!(await canOpen('fortune', viewer))) return NextResponse.json({ ok: false }, { status: 404 })
  const answers = await req.json().then((b) => b?.answers, () => null)
  if (!validAnswers(answers)) return NextResponse.json({ ok: false }, { status: 400 })
  const draw = drawPartner(answers, randomInt(2 ** 32) / 2 ** 32)
  bump('fortune.draw', viewer)
  bump(`fortune.result.${draw.main}`, viewer)
  bump(`fortune.partner.${draw.partner}`, viewer)
  return NextResponse.json({ ok: true, key: draw.main, ...draw }, { headers: { 'Cache-Control': 'no-store' } })
}
