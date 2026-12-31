import { Fragment } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import TrackedLink from './TrackedLink'
import { IconArrowRight } from './icons'
import { CofounderIllustration, TeamIllustration } from './PostIcons'

const ACTIONS = [
  {
    kind: 'team',
    href: '/teams/new',
    icon: <TeamIllustration />,
    title: 'หาทีมแข่ง',
    body: 'มีทีมแต่ยังขาดคน หรือยังไม่มีทีมก็ลงได้',
    cta: 'ลงประกาศหาทีมแข่ง',
  },
  {
    kind: 'cofounder',
    href: '/cofounder/new',
    icon: <CofounderIllustration />,
    title: 'หา Co-Founder',
    body: 'มีไอเดียแล้ว อยากได้คนมาสร้างด้วยกัน',
    cta: 'ลงประกาศหา Co-Founder',
  },
] as const

const STEPS = ['ลงประกาศฟรี', 'รับการ์ดพร้อม QR', 'แชร์ลง IG Story']
/** Back to front: the middle card is drawn last, on top. */
const SAMPLES = ['seeker', 'cofounder', 'team'] as const

/** Thai has no spaces between words: keep each phrase whole so a narrow heading breaks between phrases. */
const phrases = (text: string) =>
  text.split(' ').map((w, i) => (
    <Fragment key={i}>
      {i > 0 && ' '}
      <span className="phrase">{w}</span>
    </Fragment>
  ))

/**
 * The two kinds of post (home page and /teams): white cards on a light-blue panel, so the section reads as "your turn".
 * With `cards` (the viewer may use share cards) it also explains the card every post gets, next to sample
 * cards in the current template (images: scripts/msc-reel/site-samples.ts).
 * It sits above the posts on both pages, so on phones only the title, the sample cards and two one-line buttons are left.
 */
export default function PostActions({ heading, eventId, cards }: { heading?: string; eventId?: string; cards?: { y2027: boolean } | null }) {
  return (
    <section className={`post-actions-wrap ${cards ? 'has-cards' : ''}`}>
      <div className="post-actions-intro">
        <div className="copy">
          {heading && <h2 className="section-title post-actions-head">{phrases(heading)}</h2>}
          {cards ? (
            <>
              <p>ทุกประกาศได้การ์ดของตัวเอง เพื่อนสแกน QR แล้วเข้ามาคุยกับคุณได้เลย</p>
              <ol className="post-steps">
                {STEPS.map((s, i) => (
                  <li key={s}>
                    <span className="n">{i + 1}</span>
                    {s}
                  </li>
                ))}
              </ol>
            </>
          ) : (
            <p>ลงประกาศฟรี ใช้เวลาไม่กี่นาที แล้วให้คนที่ใช่ติดต่อคุณ</p>
          )}
        </div>
        {cards && (
          <div className="post-samples" aria-hidden="true">
            {SAMPLES.map((k) => (
              <Image key={k} className={k} src={`/assets/cards/${k}-${cards.y2027 ? 'y2027' : 'classic'}.webp`} alt="" width={600} height={1067} sizes="190px" />
            ))}
          </div>
        )}
      </div>
      <div className="post-actions">
        {ACTIONS.map((a) => {
          const href = a.kind === 'team' && eventId ? `${a.href}?event=${eventId}` : a.href
          const inner = (
            <>
              <span className="ic">{a.icon}</span>
              <span className="txt">
                <b>{a.title}</b>
                <span className="body">{a.body}</span>
              </span>
              <span className="btn btn-primary btn-pill">{a.cta}</span>
              <span className="go" aria-hidden="true">
                <IconArrowRight size={18} />
              </span>
            </>
          )
          return cards ? (
            <TrackedLink key={a.kind} metric={`banner_post_${a.kind}`} href={href} className={`post-action ${a.kind}`}>
              {inner}
            </TrackedLink>
          ) : (
            <Link key={a.kind} href={href} className={`post-action ${a.kind}`}>
              {inner}
            </Link>
          )
        })}
      </div>
    </section>
  )
}
