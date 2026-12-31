import TrackedLink from '@/components/TrackedLink'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { getViewer } from '@/lib/auth'
import { HIDDEN_METADATA, canOpen, isLaunched } from '@/lib/features'
import { CAMPAIGN, campaignDescription, visibleChapters } from '@/lib/campaign'
import { IconArrowRight } from '@/components/icons'

export const dynamic = 'force-dynamic'

/** Title, description and link preview name only the chapters that are out for this viewer. */
export async function generateMetadata(): Promise<Metadata> {
  const viewer = await getViewer()
  if (!(await canOpen('campaign', viewer))) return HIDDEN_METADATA
  const live = await isLaunched('campaign')
  const description = campaignDescription(await visibleChapters(viewer, canOpen))
  return {
    title: CAMPAIGN.name,
    description,
    // A page's openGraph replaces the root one, so the club's default picture is repeated here.
    openGraph: { title: CAMPAIGN.name, description, images: ['/assets/hero-connect.png'], locale: 'th_TH', type: 'website' },
    twitter: { title: CAMPAIGN.name, description },
    robots: live ? undefined : { index: false, follow: false },
  }
}

/** Campaign hub: only the chapters that are already released (no teasers of what isn't out). */
export default async function CampaignPage() {
  const viewer = await getViewer()
  if (!(await canOpen('campaign', viewer))) notFound()
  const chapters = await visibleChapters(viewer, canOpen)
  return (
    <div className="cmp-page">
      <section className="cmp-hero">
        <div className="inner">
          <span className="cmp-kicker">MAHIDOL STARTUP CLUB · JANUARY 2027</span>
          <h1>
            START SOMETHING. <span>2027</span>
          </h1>
          <p className="lead">ปีใหม่ ไม่ต้องรอให้พร้อม — เริ่มจากหาคนที่จะไปด้วยกัน แล้วลงมือทำสิ่งแรกในเดือนนี้</p>
          {!viewer && (
            <div className="row wrap" style={{ gap: 10, justifyContent: 'center' }}>
              <TrackedLink metric="hub_signup" href={`/login?next=${encodeURIComponent(CAMPAIGN.path)}`} className="btn btn-orange btn-pill btn-lg">
                สมัครสมาชิกฟรี
              </TrackedLink>
            </div>
          )}
        </div>
      </section>

      <div className="container cmp-body">
        <div className="cmp-tiles">
          {chapters.map((c) => (
            <article key={c.feature} className={`cmp-tile ${c.accent}`}>
              <div className="cmp-tile-head">
                <span className="no">{c.no}</span>
                <span className="date">{c.date}</span>
              </div>
              <span className="k">{c.kicker}</span>
              <h2>{c.title}</h2>
              <p>{c.blurb}</p>
              <TrackedLink metric={`hub_${c.feature}`} href={c.href} className="btn btn-primary btn-pill">
                {c.cta} <IconArrowRight size={16} />
              </TrackedLink>
            </article>
          ))}
        </div>

        {chapters.some((c) => c.feature === 'cards') && (
          <section className="cmp-how">
          <h2>ร่วมแคมเปญใน 3 ขั้น</h2>
          <ol>
            <li>
              <strong>สมัครสมาชิก</strong> ด้วย Google หรืออีเมล ไม่ถึง 1 นาที แล้วกรอกโปรไฟล์ (ทักษะ + ผลงาน)
            </li>
            <li>
              <strong>สร้างการ์ดของคุณ</strong> — โปรไฟล์ หาทีม หรือชวนคนเข้าทีม พร้อม My 2027 Goal
            </li>
            <li>
              <strong>แชร์ลง IG Story</strong> แท็ก {CAMPAIGN.hashtag} แล้วรอเพื่อนร่วมทีมสแกน QR มาหาคุณ
            </li>
          </ol>
        </section>
        )}
      </div>
    </div>
  )
}
