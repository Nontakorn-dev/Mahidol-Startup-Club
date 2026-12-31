import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import FortuneView from '@/components/fortune/FortuneView'
import { getViewer } from '@/lib/auth'
import { HIDDEN_METADATA, canOpen, isLaunched } from '@/lib/features'
import { drawQuery, fortuneOf, parseDraw } from '@/lib/fortune'
import { env } from '@/lib/env'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params, searchParams }: PageProps<'/fortune/[type]'>): Promise<Metadata> {
  if (!(await canOpen('fortune', await getViewer()))) return HIDDEN_METADATA
  const f = fortuneOf((await params).type)
  if (!f) return HIDDEN_METADATA
  const sp = await searchParams
  const draw = parseDraw(f.key, sp.with, sp.pair)!
  const title = `${f.name} · ${f.th} — Founder Fortune 2027`
  const live = await isLaunched('fortune')
  return {
    title,
    description: `${f.tagline} · เขย่าเซียมซีสตาร์ตอัปของคุณที่ Mahidol Startup Club`,
    openGraph: live ? { title, description: f.tagline, images: [{ url: `/api/fortune/card/${f.key}?format=og&${drawQuery(draw)}`, width: 1200, height: 630 }] } : undefined,
    robots: live ? undefined : { index: false, follow: false },
  }
}

/** A shared result: the friend's card and reading, and a big "find your own". */
export default async function FortuneTypePage({ params, searchParams }: PageProps<'/fortune/[type]'>) {
  const viewer = await getViewer()
  if (!(await canOpen('fortune', viewer))) notFound()
  const sp = await searchParams
  const draw = parseDraw((await params).type, sp.with, sp.pair)
  if (!draw) notFound()
  return (
    <div className="ft-result-wrap">
      <FortuneView draw={draw} siteUrl={env.siteUrl} loggedIn={Boolean(viewer)} friend />
    </div>
  )
}
