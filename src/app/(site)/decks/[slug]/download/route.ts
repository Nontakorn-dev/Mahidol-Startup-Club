import { NextResponse } from 'next/server'
import { getViewer } from '@/lib/auth'
import { canOpen } from '@/lib/features'
import { adminClient } from '@/lib/supabase/admin'
import { DECK_BUCKET, getDeckBySlug } from '@/lib/data/decks'
import { env } from '@/lib/env'

/**
 * GET /decks/{slug}/download — members only. Signed-out visitors go to sign-in and come back
 * to the deck page, which then starts the download. The PDF itself is in a private bucket;
 * members get a 2-minute signed link.
 */
export async function GET(_req: Request, ctx: RouteContext<'/decks/[slug]/download'>) {
  const { slug } = await ctx.params
  const viewer = await getViewer()
  if (!(await canOpen('decks', viewer))) return NextResponse.json({ ok: false }, { status: 404 })
  const decoded = decodeURIComponent(slug)
  const back = `/decks/${encodeURIComponent(decoded)}`
  if (!viewer) return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(`${back}?download=1`)}`, env.siteUrl), 303)
  if (viewer.profile.is_suspended) return NextResponse.redirect(new URL(back, env.siteUrl), 303)

  const deck = await getDeckBySlug(decoded, viewer.profile.role === 'admin')
  if (!deck) return NextResponse.json({ ok: false }, { status: 404 })
  // Embedded decks have no file of ours: members view them on the deck page.
  if (!deck.file_path) return NextResponse.redirect(new URL(back, env.siteUrl), 303)
  const db = adminClient()
  const { data, error } = await db.storage.from(DECK_BUCKET).createSignedUrl(deck.file_path, 120, { download: `${deck.slug}.pdf` })
  if (error || !data) return NextResponse.json({ ok: false, error: 'ไฟล์ไม่พร้อมดาวน์โหลด' }, { status: 503 })
  await db.rpc('record_deck_download', { p_deck: deck.id, p_user: viewer.userId })
  return NextResponse.redirect(data.signedUrl, { status: 303, headers: { 'Cache-Control': 'private, no-store' } })
}
