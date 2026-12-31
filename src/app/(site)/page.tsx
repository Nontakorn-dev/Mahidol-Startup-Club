import type { CSSProperties } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import SearchBox from '@/components/SearchBox'
import PostActions from '@/components/PostActions'
import SwipeStack from '@/components/SwipeStack'
import ConnectMap from '@/components/ConnectMap'
import CampaignBanner from '@/components/CampaignBanner'
import { CofounderCardView, EmptyState, EventCardH, SeekerCardView, TeamCardView } from '@/components/Cards'
import { IconArrowRight, IconPeople, IconTrophy, IconUser, IconUserPlus } from '@/components/icons'
import { getViewer } from '@/lib/auth'
import { y2027ThemeOn } from '@/lib/campaign'
import { env } from '@/lib/env'
import { canSee } from '@/lib/features'
import { PINNED_COFOUNDERS, byTrust } from '@/lib/post-order'
import { homeFeaturedEvents } from '@/lib/data/events'
import { listCofounders, listSeekers, listTeams } from '@/lib/data/community'

export const dynamic = 'force-dynamic'


const PARTNERS = [
  { src: '/assets/partners/msc-2026.png', alt: 'Mahidol Startup Club', h: 44, w: 146 },
  { src: '/assets/partners/int.png', alt: 'iNT Mahidol', h: 52, w: 105 },
  { src: '/assets/partners/mahidol.png', alt: 'Mahidol University', h: 44, w: 170 },
  { src: '/assets/partners/ted-youth.png', alt: 'Mahidol TED Youth Startup', h: 50, w: 150 },
]

function Marquee() {
  const set = [...PARTNERS, ...PARTNERS]
  return (
    <section aria-label="Partners" className="marquee">
      <div className="mask">
        <div className="track">
          {[0, 1].map((k) => (
            <div key={k} className="set" aria-hidden={k === 1 || undefined}>
              {set.map((p, i) => (
                <Image key={i} src={p.src} alt={k ? '' : p.alt} width={p.w} height={p.h} style={{ '--h': `${p.h}px` } as CSSProperties} />
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export default async function HomePage() {
  const viewer = await getViewer()
  const uid = viewer?.userId ?? null
  const showFortune = await canSee('fortune', viewer)
  const [{ events, openCount }, teams, seekers, latest, pinned] = await Promise.all([
    homeFeaturedEvents(),
    listTeams(uid, { limit: 6 }),
    listSeekers(uid, { limit: 6 }),
    listCofounders(uid, { limit: 6 }),
    listCofounders(uid, { ids: PINNED_COFOUNDERS }),
  ])
  const cofounders = [...pinned, ...latest.filter((c) => !PINNED_COFOUNDERS.includes(c.id))]
  // One feed, pinned posts then newest first: teams looking for people, people looking for a team, co-founder posts.
  const loggedIn = Boolean(viewer)
  const share = (await canSee('cards', viewer)) ? { siteUrl: env.siteUrl, y2027: y2027ThemeOn() } : null
  const feed = [
    ...teams.map((t) => ({ kind: 'team' as const, author: t.author, at: t.created_at, node: <TeamCardView t={t} loggedIn={loggedIn} share={share} />, key: `t-${t.id}` })),
    ...seekers.map((s) => ({ kind: 'seeker' as const, author: s.author, at: s.created_at, node: <SeekerCardView s={s} loggedIn={loggedIn} share={share} />, key: `s-${s.id}` })),
    ...cofounders.map((c) => ({ kind: 'cofounder' as const, author: c.author, at: c.created_at, node: <CofounderCardView c={c} loggedIn={loggedIn} share={share} />, key: `c-${c.id}` })),
  ]
    .sort(byTrust)
    .slice(0, 6)

  return (
    <>
      <section className="hero">
        <div className="inner">
          <div className="hero-copy">
            <ConnectMap />
            <span className="eyebrow">สนับสนุนโดย iNT มหาวิทยาลัยมหิดล</span>
            <h1 className="mantra">
              <span className="line">Hands-on Experience.</span>
              <span className="line accent">Support, Connect.</span>
            </h1>
            <p className="hero-lead">
              ชมรมสตาร์ตอัพมหาวิทยาลัยมหิดล สำหรับคนที่อยากลงมือทำจริง มีคนซัพพอร์ต และได้เจอเพื่อนร่วมทาง
            </p>
            <div className="hero-search">
              <SearchBox variant="hero" />
            </div>
            <nav aria-label="Explore" className="explore-block">
              <div className="explore">
                <Link href="/opportunities">
                  <span className="ic">
                    <IconTrophy size={18} />
                  </span>
                  งานแข่ง &amp; ทุน
                </Link>
                <Link href="/teams">
                  <span className="ic">
                    <IconPeople size={18} />
                  </span>
                  {/* Short label here only; the page itself is "หาทีม & Co-Founder" */}
                  หาทีม
                </Link>
                <Link href="/people">
                  <span className="ic">
                    <IconUserPlus size={18} />
                  </span>
                  เครือข่าย
                </Link>
              </div>
              {showFortune && (
                <Link href="/fortune" className="ft-strip">
                  <img src="/assets/fortune/cup.webp" alt="" width={404} height={886} />
                  <span className="tx">
                    <b>เซียมซีคู่หู 2027</b>
                    <span className="d">
                      <span className="how">ตอบ 9 ข้อ <span className="then">แล้ว</span></span>เขย่าหาคู่หู<span className="who"> Founder </span>ที่เข้ากับคุณ
                    </span>
                  </span>
                  <span className="go">
                    <em>เริ่มเล่น</em> <IconArrowRight size={18} />
                  </span>
                </Link>
              )}
            </nav>
          </div>
          <div className="art" style={{ flex: '1 1 420px', minWidth: 0, justifyContent: 'center' }}>
            <Image
              src="/assets/hero-connect.png"
              alt="MSC Connect: คุณเชื่อมกับเพื่อนร่วมทีม Mentor Startup Partner และนักลงทุน"
              width={500}
              height={500}
              priority
              style={{ width: '100%', maxWidth: 500, height: 'auto' }}
            />
          </div>
        </div>
      </section>

      <Marquee />

      <CampaignBanner viewer={viewer} variant="home" />

      <section style={{ background: 'linear-gradient(180deg, #F4F7FC 0%, #E1E9F8 100%)' }}>
        <div className="container section home-open">
          <div className="head-row">
            <h2 className="section-title">เปิดรับสมัครอยู่ตอนนี้</h2>
            <Link href="/opportunities" className="cta-link hide-phone">
              <span>
                ดู<span className="only-tablet">งานที่เปิดรับ</span>ทั้งหมด{openCount ? ` ${openCount} งาน` : ''}
              </span>
              <span className="arrow" aria-hidden="true">
                <IconArrowRight size={18} />
              </span>
            </Link>
          </div>
          {events.length ? (
            <>
              <Link href="/opportunities" className="cta-link cta-block">
                ดูงานที่เปิดรับทั้งหมด{openCount ? ` ${openCount} งาน` : ''}
                <span className="arrow" aria-hidden="true">
                  <IconArrowRight size={18} />
                </span>
              </Link>
              <SwipeStack className="home-open-grid" label="งานที่เปิดรับสมัคร" items={events.map((e) => ({ key: e.id, node: <EventCardH e={e} /> }))} />
            </>
          ) : (
            <EmptyState title="ยังไม่มีงานที่เปิดรับตอนนี้" body="ติดตามประกาศจากชมรมผ่าน LINE ได้เลย" />
          )}
        </div>
      </section>

      <section style={{ background: 'linear-gradient(180deg, #E1E9F8 0%, #F4F7FC 45%, #FFFFFF 100%)' }}>
        <div className="container section home-seekers">
          <div className="head-row posts-head" style={{ marginBottom: 24 }}>
            <div className="stack" style={{ gap: 6 }}>
              <h2 className="section-title">หาทีม &amp; Co-Founder</h2>
              <p className="home-posts-sub">
                <span className="long">ทีมแข่งที่เปิดรับสมาชิก ผู้ที่ต้องการเข้าร่วมทีม และผู้ที่หา Co-Founder</span>
                <span className="short">เจอเพื่อนร่วมทีมและผู้ร่วมก่อตั้งที่นี่</span>
              </p>
            </div>
            <Link href="/teams" className="cta-link">
              ดูทั้งหมด
              <span className="arrow" aria-hidden="true">
                <IconArrowRight size={18} />
              </span>
            </Link>
          </div>

          <PostActions heading={feed.length ? (share ? 'ลงประกาศ รับการ์ดไว้แชร์' : 'ลงประกาศ') : 'ยังไม่มีประกาศ — ลงเป็นคนแรกได้เลย'} cards={share} />

          <Link href="/teams" className="cta-link posts-cta-block">
            ดูประกาศทั้งหมด
            <span className="arrow" aria-hidden="true">
              <IconArrowRight size={18} />
            </span>
          </Link>

          {feed.length > 0 && <SwipeStack className="home-posts" label="ประกาศหาทีมและ Co-Founder" items={feed.map((f) => ({ key: f.key, node: f.node }))} />}
        </div>
      </section>
    </>
  )
}
