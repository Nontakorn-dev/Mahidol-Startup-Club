'use client'
import Image from 'next/image'
import Link from 'next/link'
import { useCallback, useRef, useState } from 'react'
import { IconChevronRight, IconDownload, IconLock } from './icons'

/**
 * Slide viewer for a PDF deck: the free preview pages one at a time (← → buttons, arrow keys, swipe),
 * then a locked slide — sign in, or download the full PDF when signed in.
 */
export default function DeckViewer({
  title,
  slides,
  teaser,
  pages,
  loggedIn,
  loginHref,
  downloadHref,
}: {
  title: string
  /** Public preview images of the first pages. */
  slides: string[]
  /** Blurred image of the next page, behind the locked slide. */
  teaser: string | null
  /** Total pages in the PDF. */
  pages: number
  loggedIn: boolean
  loginHref: string
  downloadHref: string
}) {
  const locked = Math.max(0, pages - slides.length)
  const count = slides.length + (locked > 0 ? 1 : 0)
  const [i, setI] = useState(0)
  const go = useCallback((n: number) => setI(Math.max(0, Math.min(count - 1, n))), [count])
  const start = useRef<number | null>(null)
  const onLock = i === slides.length

  return (
    <div
      className="dv"
      role="region"
      aria-roledescription="carousel"
      aria-label={`ตัวอย่าง ${title}`}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') go(i + 1)
        if (e.key === 'ArrowLeft') go(i - 1)
      }}
    >
      <div
        className="dv-stage"
        onPointerDown={(e) => (start.current = e.clientX)}
        onPointerUp={(e) => {
          if (start.current === null) return
          const dx = e.clientX - start.current
          start.current = null
          if (Math.abs(dx) > 40) go(i + (dx < 0 ? 1 : -1))
        }}
      >
        <div className="dv-track" style={{ transform: `translateX(-${i * 100}%)` }}>
          {slides.map((src, n) => (
            <div key={src} className="dv-slide" aria-hidden={n !== i}>
              <Image src={src} alt={`${title} หน้า ${n + 1}`} fill sizes="(max-width: 900px) 100vw, 780px" priority={n === 0} draggable={false} />
            </div>
          ))}
          {locked > 0 && (
            <div className="dv-slide dv-lock" aria-hidden={!onLock}>
              {teaser && <Image src={teaser} alt="" fill sizes="400px" className="dv-teaser" aria-hidden="true" />}
              <div className="dv-lock-body">
                <span className="dv-lock-ic">{loggedIn ? <IconDownload size={26} /> : <IconLock size={26} />}</span>
                <strong>อีก {locked} หน้า{loggedIn ? '' : ' สำหรับสมาชิก'}</strong>
                <span>{loggedIn ? 'ดาวน์โหลด PDF เพื่อดูฉบับเต็ม' : 'เข้าสู่ระบบ (ฟรี) เพื่อดาวน์โหลดฉบับเต็ม'}</span>
                {loggedIn ? (
                  <a href={downloadHref} className="btn btn-primary btn-pill" tabIndex={onLock ? 0 : -1}>
                    <IconDownload size={18} /> ดาวน์โหลด PDF ({pages} หน้า)
                  </a>
                ) : (
                  <Link href={loginHref} className="btn btn-primary btn-pill" tabIndex={onLock ? 0 : -1}>
                    <IconLock size={18} /> เข้าสู่ระบบ
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>
        {i > 0 && (
          <button type="button" className="dv-nav prev" aria-label="หน้าก่อนหน้า" onClick={() => go(i - 1)}>
            <IconChevronRight size={22} />
          </button>
        )}
        {i < count - 1 && (
          <button type="button" className="dv-nav next" aria-label="หน้าถัดไป" onClick={() => go(i + 1)}>
            <IconChevronRight size={22} />
          </button>
        )}
      </div>

      <div className="dv-bar">
        <div className="dv-progress" aria-hidden="true">
          {Array.from({ length: Math.min(pages, 40) }, (_, n) => (
            <span key={n} className={n < slides.length ? (n <= i ? 'on' : '') : onLock ? 'lock on' : 'lock'} />
          ))}
        </div>
        <div className="dv-controls">
          <button type="button" aria-label="หน้าก่อนหน้า" onClick={() => go(i - 1)} disabled={i === 0} className="dv-arrow prev">
            <IconChevronRight size={18} />
          </button>
          <span className="dv-count" aria-live="polite">
            {onLock ? (
              <>
                <IconLock size={13} /> {slides.length + 1}–{pages} / {pages}
              </>
            ) : (
              `${i + 1} / ${pages}`
            )}
          </span>
          <button type="button" aria-label="หน้าถัดไป" onClick={() => go(i + 1)} disabled={i === count - 1} className="dv-arrow">
            <IconChevronRight size={18} />
          </button>
          <span className="dv-spacer" />
          {loggedIn ? (
            <a href={downloadHref} className="dv-cta">
              <IconDownload size={16} /> ดาวน์โหลด PDF
            </a>
          ) : (
            <span className="dv-hint">
              <IconLock size={14} /> ดูฟรี {slides.length} หน้าแรก
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
