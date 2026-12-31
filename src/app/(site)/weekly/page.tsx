import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { EmptyState, EventCard } from '@/components/Cards'
import Crumbs from '@/components/Crumbs'
import { getViewer } from '@/lib/auth'
import { HIDDEN_METADATA, canOpen, canSee, isLaunched } from '@/lib/features'
import { addDays, closingInWeek, currentWeek, weekOf, weeklyToday } from '@/lib/weekly'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  if (!(await canOpen('weekly', await getViewer()))) return HIDDEN_METADATA
  const live = await isLaunched('weekly')
  return {
    title: 'MSC Weekly Opportunities — งานแข่ง & ทุน ปิดรับสัปดาห์นี้',
    description: 'สรุปงานแข่งและทุนที่ใกล้ปิดรับ อัปเดตทุกวันจันทร์โดย Mahidol Startup Club',
    robots: live ? undefined : { index: false, follow: false },
  }
}

/**
 * The web edition of the Monday IG carousel: the same week as that issue (Monday–Sunday, Bangkok)
 * — what is still open of it — then next week.
 */
export default async function WeeklyPage() {
  const viewer = await getViewer()
  if (!(await canOpen('weekly', viewer))) notFound()
  const week = currentWeek(weeklyToday())
  const following = weekOf(addDays(week.monday, 7))
  const [v2, thisWeek, nextWeek] = await Promise.all([canSee('redesign', viewer), closingInWeek(week), closingInWeek(following)])
  const issue = week.issue
  return (
    <div className="bg-soft">
      <section className="page-head weekly-head">
        <div className="inner" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 14 }}>
          <Crumbs smart back="/opportunities" trail={[{ label: 'งานแข่ง & ทุน', href: '/opportunities' }, { label: 'MSC Weekly' }]} />
          <span className="tag tag-yellow" style={{ alignSelf: 'flex-start' }}>
            MSC WEEKLY OPPORTUNITIES{issue ? ` · #${issue}` : ''}
          </span>
          <h1>ปิดรับสัปดาห์นี้</h1>
          <p className="lead" style={{ maxWidth: 720 }}>
            {week.label} · {thisWeek.length} งานที่ยังเปิดรับ — สรุปให้ทุกวันจันทร์ ไม่พลาดเดดไลน์ แล้วหาเพื่อนร่วมทีมได้ทันที
          </p>
          <div className="row wrap" style={{ gap: 10 }}>
            <Link href="/teams" className="btn btn-primary btn-pill">
              หาเพื่อนร่วมทีม
            </Link>
            <Link href={viewer ? '/me#line' : '/login?next=%2Fme%23line'} className="btn btn-outline btn-pill">
              เตือนก่อนปิดรับผ่าน LINE
            </Link>
          </div>
        </div>
      </section>
      <div className="container stack" style={{ paddingTop: 28, paddingBottom: 96, gap: 28 }}>
        {thisWeek.length ? (
          <div className={`grid-events ${v2 ? 'v2' : ''}`}>
            {thisWeek.map((e) => (
              <EventCard key={e.id} e={e} v2={v2} />
            ))}
          </div>
        ) : (
          <EmptyState title="สัปดาห์นี้ยังไม่มีงานที่ใกล้ปิดรับ" body="ดูงานที่เปิดรับทั้งหมด แล้วกดบันทึกไว้ เราจะเตือนก่อนปิด 3 วัน" action={<Link href="/opportunities" className="btn btn-primary btn-pill">ดูงานทั้งหมด</Link>} />
        )}
        {nextWeek.length > 0 && (
          <section className="stack" style={{ gap: 14 }}>
            <h2 style={{ margin: 0, fontSize: 22 }}>
              สัปดาห์หน้า · {following.label} ({nextWeek.length} งาน)
            </h2>
            <div className={`grid-events ${v2 ? 'v2' : ''}`}>
              {nextWeek.map((e) => (
                <EventCard key={e.id} e={e} v2={v2} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
