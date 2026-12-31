import type { MetadataRoute } from 'next'
import { listPublishedEvents } from '@/lib/data/events'
import { listPublishedDecks } from '@/lib/data/decks'
import { isLaunched } from '@/lib/features'
import { FORTUNE_KEYS } from '@/lib/fortune'

export const dynamic = 'force-dynamic'

/** Public pages only — a feature's pages appear here once it is released (never before). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'
  const [events, decksLive, campaignLive, fortuneLive, weeklyLive] = await Promise.all([
    listPublishedEvents().catch(() => []),
    isLaunched('decks'),
    isLaunched('campaign'),
    isLaunched('fortune'),
    isLaunched('weekly'),
  ])
  const decks = decksLive ? await listPublishedDecks().catch(() => []) : []
  return [
    { url: site, changeFrequency: 'daily', priority: 1 },
    { url: `${site}/opportunities`, changeFrequency: 'daily' },
    { url: `${site}/teams` },
    { url: `${site}/cofounder` },
    ...events.map((e) => ({ url: `${site}/opportunities/${e.slug}`, lastModified: e.updated_at })),
    ...(decksLive ? [{ url: `${site}/decks` }] : []),
    ...decks.map((d) => ({ url: `${site}/decks/${encodeURIComponent(d.slug)}`, lastModified: d.updated_at })),
    ...(campaignLive ? [{ url: `${site}/start-something` }] : []),
    ...(fortuneLive ? [{ url: `${site}/fortune`, priority: 0.8 }, ...FORTUNE_KEYS.map((k) => ({ url: `${site}/fortune/${k}` }))] : []),
    ...(weeklyLive ? [{ url: `${site}/weekly`, changeFrequency: 'weekly' as const }] : []),
  ]
}
