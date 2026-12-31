import Link from 'next/link'
import TrackedLink from '@/components/TrackedLink'
import type { Viewer } from '@/lib/auth'
import { canSee } from '@/lib/features'
import { CAMPAIGN, campaignLine, visibleChapters } from '@/lib/campaign'
import { closingInWeek, currentWeek, weeklyToday } from '@/lib/weekly'
import { IconArrowRight } from './icons'

/**
 * START SOMETHING. 2027 banners. Each renders nothing unless the viewer may see it (release control):
 *   home  — campaign strip with the chapters that are already out (its copy, too, names only those)
 *   weekly — "MSC Weekly Opportunities" on /opportunities
 */
export default async function CampaignBanner({ viewer, variant }: { viewer: Viewer | null; variant: 'home' | 'weekly' }) {
  if (variant === 'weekly') {
    if (!(await canSee('weekly', viewer))) return null
    // Same week and count as /weekly and the Monday post.
    const closingCount = (await closingInWeek(currentWeek(weeklyToday()))).length
    return (
      <TrackedLink metric="banner_weekly" href="/weekly" className="cmp-strip weekly">
        <span className="cmp-strip-k">MSC WEEKLY</span>
        <span className="cmp-strip-t">
          สรุปงานแข่ง &amp; ทุนปิดรับสัปดาห์นี้{closingCount ? ` ${closingCount} งาน` : ''} — อัปเดตทุกวันจันทร์
        </span>
        <IconArrowRight size={18} />
      </TrackedLink>
    )
  }

  if (!(await canSee('campaign', viewer))) return null
  const chapters = await visibleChapters(viewer)
  if (!chapters.length) return null
  return (
    <section className="cmp-banner" aria-label={CAMPAIGN.name}>
      <div className="cmp-inner">
        <div className="cmp-copy">
          <span className="cmp-kicker">MAHIDOL STARTUP CLUB · JANUARY 2027</span>
          <h2>
            START SOMETHING. <span>2027</span>
          </h2>
          <p>{campaignLine(chapters)}</p>
          <Link href={CAMPAIGN.path} className="cmp-more">
            ดูทั้งแคมเปญ <IconArrowRight size={16} />
          </Link>
        </div>
        <div className="cmp-chapters">
          {chapters.map((c) => (
            <TrackedLink key={c.feature} metric={`banner_${c.feature}`} href={c.href} className={`cmp-ch ${c.accent}`}>
              <span className="no">{c.no}</span>
              <span className="t">{c.title}</span>
              <span className="d">{c.kicker}</span>
            </TrackedLink>
          ))}
        </div>
      </div>
    </section>
  )
}
