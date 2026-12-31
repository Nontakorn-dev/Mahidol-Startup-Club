'use client'
import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import TrackedLink from '../TrackedLink'
import { IconClose as IconX } from '../icons'
import { arriveAsNewVisit, hasPlayedFortune, markSeen } from '@/lib/fortune-visit'

/** Only over the browsing pages: never over a form, a chat, or a post somebody was sent. */
const PAGES = ['/', '/opportunities', '/teams', '/people']

/** The visitor has the site in front of them. Reading one page for an hour is still the same visit. */
let here = false

/**
 * The pop-up that invites visitors to play เซียมซี, once per visit, until they have played to the end.
 * Closes with ✕, "ไว้ก่อน", Esc or a tap outside, and then stays away until they come back after 30 minutes.
 */
export default function FortuneInvite() {
  const path = usePathname()
  const dialog = useRef<HTMLDialogElement>(null)
  const due = useRef(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const check = () => {
      if (document.visibilityState !== 'visible') {
        here = false
        markSeen()
        return
      }
      if (here) markSeen()
      else if (arriveAsNewVisit()) due.current = true
      here = true
      if (path.startsWith('/fortune') || hasPlayedFortune()) due.current = false // already there, or done
      if (!due.current || !PAGES.includes(path)) return
      clearTimeout(timer)
      timer = setTimeout(() => {
        const typing = document.activeElement?.matches('input, textarea, select')
        if (typing || document.querySelector('[role="dialog"], [aria-expanded="true"]')) return
        due.current = false
        setOpen(true)
      }, 900)
    }
    check()
    document.addEventListener('visibilitychange', check)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [path])

  useEffect(() => {
    if (!open) return
    const d = dialog.current
    if (d && !d.open) d.showModal()
    const root = document.documentElement
    const before = root.style.overflow
    root.style.overflow = 'hidden'
    return () => {
      root.style.overflow = before
    }
  }, [open])

  if (!open) return null
  const close = () => dialog.current?.close()
  return (
    <dialog ref={dialog} className="ft-invite" aria-labelledby="ft-invite-title" onClose={() => setOpen(false)} onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="in">
        <button type="button" className="x" onClick={close} aria-label="ปิด">
          <IconX size={22} />
        </button>
        <div className="scene" aria-hidden="true">
          <i />
          <i className="late" />
          <b style={{ left: '9%', top: '20%' }}>๗</b>
          <b style={{ left: '80%', top: '34%', animationDelay: '-0.8s' }}>๓</b>
          <b style={{ left: '14%', top: '66%', animationDelay: '-1.4s' }}>๙</b>
          <b style={{ left: '76%', top: '72%', animationDelay: '-0.4s' }}>๑๒</b>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/assets/fortune/cup.webp" alt="" width={404} height={886} />
        </div>
        <h2 id="ft-invite-title">
          ปีนี้คู่หูของคุณ
          <span>คือ Founder สายไหน?</span>
        </h2>
        <p>ตอบ 9 ข้อ แล้วเขย่าเซียมซีหาคู่หูที่เข้ากับคุณ</p>
        {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
        <TrackedLink metric="fortune_popup" href="/fortune#play" className="go" autoFocus onClick={close}>
          เริ่มเล่น
        </TrackedLink>
        <button type="button" className="later" onClick={close}>
          ไว้ก่อน
        </button>
      </div>
    </dialog>
  )
}
