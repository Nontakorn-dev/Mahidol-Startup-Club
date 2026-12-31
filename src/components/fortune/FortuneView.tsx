'use client'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import TrackedLink from '@/components/TrackedLink'
import { FORTUNES, drawQuery, fortuneArt, fortuneOf, pairReason, partnerHref, thaiNumber, type FortuneDraw, type FortuneKey } from '@/lib/fortune'
import { CHANCES } from '@/lib/fortune-quiz'
import { IconCheck, IconCopy } from '../icons'
import FortuneShare from './FortuneShare'

/** The tile of a founder type (static inline SVG from our own data). */
export function FortuneEmblem({ f, size = 160 }: { f: { key: FortuneKey }; size?: number }) {
  return <span className="ft-emblem" style={{ width: size, height: size }} dangerouslySetInnerHTML={{ __html: fortuneArt(f.key, size) }} />
}

/**
 * One finished draw: the card (the same picture that gets shared) unrolls, the partner is circled,
 * and next to it a short profile to present yourself with. Used on /fortune and /fortune/[type].
 */
export default function FortuneView({
  draw,
  picks,
  siteUrl,
  loggedIn,
  friend = false,
  onShake,
  onRestart,
}: {
  draw: FortuneDraw
  /** Answers per type — only right after the quiz. */
  picks?: Record<FortuneKey, number>
  siteUrl: string
  loggedIn: boolean
  /** Someone else's result (opened from a shared link). */
  friend?: boolean
  onShake?: () => void
  onRestart?: () => void
}) {
  const f = fortuneOf(draw.main)!
  const second = draw.second ? fortuneOf(draw.second)! : null
  const partner = fortuneOf(draw.partner)!
  const path = `/fortune/${f.key}?${drawQuery(draw)}`
  const src = `/api/fortune/card/${f.key}?format=story&${drawQuery(draw)}`
  const [ready, setReady] = useState(friend)
  const [copied, setCopied] = useState(false)
  const card = useRef<HTMLImageElement>(null)

  // The card may have loaded before React took over, or not come at all: show what there is.
  useEffect(() => {
    if (card.current?.complete) setReady(true)
    const t = setTimeout(() => setReady(true), 4000)
    return () => clearTimeout(t)
  }, [])

  const types = second ? `${f.th}และ${second.th}` : f.th
  const strengths = second ? [f.strengths[0], f.strengths[1], second.strengths[0]] : f.strengths
  const watch = second ? [f.watchOut[0], second.watchOut[0]] : f.watchOut
  const intro = `เป็น Founder ${types} จุดเด่นคือ${f.strengths[0]} และ${(second ?? f).strengths[second ? 0 : 1]} กำลังมองหาคู่หู${partner.th}ที่จะช่วย${partner.brings}`
  const bars = picks ? FORTUNES.filter((t) => picks[t.key] > 0).sort((a, b) => Number(b.key === f.key) - Number(a.key === f.key) || picks[b.key] - picks[a.key]).slice(0, 4) : []

  async function copy() {
    try {
      await navigator.clipboard.writeText(intro)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* the text is on screen and can be selected */
    }
  }

  return (
    <article className="ft-result">
      <div className="ft-card-col">
        <div className={`ft-card ${ready ? 'open' : ''}`}>
          <div className="sheet">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              ref={card}
              src={src}
              width={1080}
              height={1920}
              onLoad={() => setReady(true)}
              alt={`การ์ดเซียมซีใบที่ ${thaiNumber(f.stick)} ${f.name} ${types} ${f.tagline} คู่หูเสริมดวง ${partner.name} ${partner.th} ภารกิจปี 2027 ${f.mission}`}
            />
            <svg className="pen" viewBox="-10 -10 620 400" preserveAspectRatio="none" aria-hidden="true">
              <path d="M96 342C0 262 -4 84 150 42C330 -4 548 26 584 170C600 316 380 376 190 356C82 340 34 272 52 186" pathLength={1} />
            </svg>
          </div>
          <i className="roll" />
        </div>
        {!friend && <FortuneShare fortuneKey={f.key} text={`ปี 2027 เราเป็น Founder ${types} คู่หูคือ${partner.th}`} src={src} pageUrl={`${siteUrl}${path}`} />}
      </div>

      <div className="ft-side">
        <header>
          <p>{friend ? 'ผลเซียมซีของเพื่อนคุณ' : 'โปรไฟล์ Founder ของคุณ'}</p>
          <h1>
            {f.name}
            {second && <span> + {second.name}</span>}
          </h1>
          <p className="ft-description">{second && <strong>{f.name} · </strong>}{f.tagline}</p>
          {second && <p className="ft-description"><strong>{second.name} · </strong>{second.tagline}</p>}
        </header>

        {bars.length > 0 && (
          <dl className="ft-bars">
            {bars.map((t) => (
              <div key={t.key}>
                <dt>{t.th}</dt>
                <dd>
                  <i>
                    <u style={{ width: `${(picks![t.key] / CHANCES) * 100}%`, background: t.color }} />
                  </i>
                  {picks![t.key]}/{CHANCES}
                </dd>
              </div>
            ))}
          </dl>
        )}

        {!friend && (
          <section className="ft-intro-text">
            <h2>แนะนำตัวแบบสั้น</h2>
            <p>{intro}</p>
            <button type="button" onClick={copy}>
              {copied ? <IconCheck size={16} /> : <IconCopy size={16} />} {copied ? 'คัดลอกแล้ว' : 'คัดลอกไปใช้'}
            </button>
          </section>
        )}

        <div className="ft-lists">
          <section>
            <h2>จุดแข็ง</h2>
            <ul>
              {strengths.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </section>
          <section>
            <h2>สิ่งที่ควรระวัง</h2>
            <ul>
              {watch.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </section>
        </div>

        <section className="ft-partner">
          <FortuneEmblem f={partner} size={64} />
          <div>
            <h2>
              คู่หู {partner.name} {partner.th}
            </h2>
            <p>{pairReason(f.key, partner.key)}</p>
          </div>
        </section>
        <p className="ft-lucky">ของเสริมดวง: {f.luckyItem}</p>

        {friend ? (
          <Link href="/fortune" className="btn btn-orange btn-pill btn-lg">
            หาสายและคู่หูของคุณ
          </Link>
        ) : (
          <>
            <TrackedLink metric="fortune_partner" href={partnerHref(partner.key)} className="btn btn-orange btn-pill btn-lg">
              ไปหาคู่หู {partner.name}
            </TrackedLink>
            {!loggedIn && (
              <p className="ft-join">
                อยากให้คู่หูทักมาหา?{' '}
                <TrackedLink metric="fortune_signup" href={`/login?next=${encodeURIComponent(path)}`}>
                  สมัครสมาชิกฟรีแล้วลงประกาศ
                </TrackedLink>
              </p>
            )}
            <div className="ft-again">
              <button type="button" onClick={onShake}>
                เขย่าอีกครั้ง
              </button>
              <button type="button" onClick={onRestart}>
                ตอบคำถามใหม่
              </button>
            </div>
          </>
        )}
      </div>
    </article>
  )
}
