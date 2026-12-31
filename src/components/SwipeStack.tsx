'use client'
import { useCallback, useEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { IconArrowRight, IconBack } from './icons'

/** Same breakpoint as the `.swipe` rules in globals.css. */
const PHONE = '(max-width: 640px)'
const SPRING = 'transform 0.42s cubic-bezier(0.22, 1.25, 0.36, 1), opacity 0.3s ease'
const FLING_MS = 380
const FLING = `transform ${FLING_MS}ms cubic-bezier(0.3, 0.6, 0.4, 1), opacity ${FLING_MS}ms ease-in`

type Drag = { id: number; x: number; y: number; low: boolean; locked: boolean; dx: number; pulled: HTMLElement | null; trail: { x: number; t: number }[] }

/**
 * A stack of cards to swipe through on phones. Right: the top card goes off to the right and the next one comes
 * up. Left: the previous card is pulled back in from the right. It goes round, so the first and last card are
 * neighbours. On wider screens it is just the grid given by `className`.
 *
 * The cards are moved by writing styles straight to the DOM, so a drag never re-renders them. The top card has no
 * transform while it rests: the cards open dialogs (position: fixed), which a transform would trap inside the card.
 */
export default function SwipeStack({ items, className, label }: { items: { key: string; node: ReactNode }[]; className: string; label: string }) {
  const n = items.length
  const stage = useRef<HTMLDivElement>(null)
  const cur = useRef(0)
  const on = useRef(false)
  const drag = useRef<Drag | null>(null)
  const swiped = useRef(false)
  const touched = useRef(false)
  const leaving = useRef(new Map<HTMLElement, ReturnType<typeof setTimeout>>())
  const [index, setIndex] = useState(0)

  const cards = () => Array.from(stage.current?.children ?? []) as HTMLElement[]

  /**
   * Lay the stack out. `lift` 0–1: how far the cards behind have come forward while the top one is dragged away;
   * 0 to –1: how far they have all sunk back while the previous card (`pulled`, moved by the finger) comes in.
   */
  const layout = useCallback((lift: number, animate: boolean, pulled: HTMLElement | null = null) => {
    const all = cards()
    all.forEach((el, k) => {
      if (el === pulled || leaving.current.has(el)) return
      const pos = (k - cur.current + all.length) % all.length
      el.inert = pos !== 0
      el.style.zIndex = String(Math.max(4 - pos, 0))
      if (pos === 0 && lift > 0) return // the finger moves this one
      const depth = Math.max(pos - lift, 0)
      el.style.transition = animate ? SPRING : 'none'
      el.style.transform = depth === 0 ? 'none' : `translate3d(0, ${depth * 13}px, 0) scale(${1 - depth * 0.05})`
      el.style.opacity = String(Math.min(Math.max(3 - pos + lift, 0), 1))
      el.style.visibility = pos <= 3 ? 'visible' : 'hidden'
    })
  }, [])

  const settle = useCallback((el: HTMLElement) => {
    clearTimeout(leaving.current.get(el))
    leaving.current.delete(el)
  }, [])

  /** Throw a card off to the right, then slip it in at its place further back. */
  const sendOff = useCallback(
    (el: HTMLElement, dy: number) => {
      settle(el)
      el.inert = true
      el.style.zIndex = '5'
      el.style.transition = FLING
      el.style.transform = `translate3d(${window.innerWidth + 60}px, ${dy}px, 0) rotate(16deg)`
      leaving.current.set(
        el,
        setTimeout(() => {
          // It fades in if its place is visible (stacks of 2–3).
          leaving.current.delete(el)
          el.style.transition = 'none'
          el.style.opacity = '0'
          el.style.transform = 'translate3d(0, 26px, 0) scale(0.9)'
          void el.offsetWidth
          if (on.current && !drag.current?.locked) layout(0, true)
        }, FLING_MS),
      )
    },
    [layout, settle],
  )

  /** Throw the top card off; the next one is ready to be dragged straight away. */
  const next = useCallback(
    (dy = 0) => {
      const all = cards()
      const el = all[cur.current]
      if (!el || all.length < 2) return
      sendOff(el, dy)
      cur.current = (cur.current + 1) % all.length
      setIndex(cur.current)
      layout(0, true)
    },
    [layout, sendOff],
  )

  /** Bring the previous card back from the side. */
  const back = useCallback(() => {
    const all = cards()
    if (all.length < 2) return
    cur.current = (cur.current - 1 + all.length) % all.length
    const el = all[cur.current]
    settle(el)
    el.style.transition = 'none'
    el.style.visibility = 'visible'
    el.style.opacity = '1'
    el.style.zIndex = '5'
    el.style.transform = `translate3d(${window.innerWidth + 60}px, 0, 0) rotate(14deg)`
    void el.offsetWidth
    setIndex(cur.current)
    layout(0, true)
  }, [layout, settle])

  // Stack on phones only; hand the cards back to the grid when the screen gets wider.
  useEffect(() => {
    const mq = window.matchMedia(PHONE)
    const pending = leaving.current
    const apply = () => {
      pending.forEach((t) => clearTimeout(t))
      pending.clear()
      drag.current = null
      on.current = mq.matches && n > 1
      if (cur.current >= n) cur.current = 0
      setIndex(cur.current)
      if (on.current) return layout(0, false)
      cards().forEach((el) => {
        el.inert = false
        el.removeAttribute('style')
      })
    }
    apply()
    mq.addEventListener('change', apply)
    return () => {
      mq.removeEventListener('change', apply)
      pending.forEach((t) => clearTimeout(t))
      pending.clear()
    }
  }, [n, layout])

  // First time the stack is on screen: the top card leans aside once, to show it can be swiped.
  useEffect(() => {
    const el = stage.current
    if (!el || n < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        io.disconnect()
        if (!on.current || touched.current) return
        cards()[cur.current]?.animate(
          [{ transform: 'none' }, { transform: 'translate3d(34px, 0, 0) rotate(3.5deg)', offset: 0.45 }, { transform: 'none' }],
          { duration: 900, delay: 250, easing: 'cubic-bezier(0.45, 0, 0.25, 1)' },
        )
      },
      { threshold: 0.7 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [n])

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    swiped.current = false
    if (!on.current || !e.isPrimary || e.button !== 0 || drag.current) return
    const top = cards()[cur.current]
    const target = e.target as HTMLElement
    // Not from a card behind, and not inside a dialog the card has opened
    if (!top?.contains(target) || target.closest('.modal-backdrop, [role="dialog"]')) return
    touched.current = true
    const box = top.getBoundingClientRect()
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, low: e.clientY > box.top + box.height * 0.6, locked: false, dx: 0, pulled: null, trail: [{ x: e.clientX, t: e.timeStamp }] }
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    const top = cards()[cur.current]
    if (!d.locked) {
      if (Math.abs(dx) < 7 && Math.abs(dy) < 7) return
      // Mostly up or down: that is a scroll, not a swipe
      if (Math.abs(dy) > Math.abs(dx)) {
        drag.current = null
        return
      }
      d.locked = true
      swiped.current = true
      top.getAnimations().forEach((a) => a instanceof CSSTransition || a.cancel())
      stage.current?.setPointerCapture(e.pointerId)
    }
    d.dx = dx
    d.trail.push({ x: e.clientX, t: e.timeStamp })
    while (d.trail.length > 2 && e.timeStamp - d.trail[0].t > 90) d.trail.shift()
    const width = window.innerWidth
    const share = Math.min(Math.abs(dx) / (width * 0.45), 1) || 0.001
    if (dx < 0) {
      // Leftwards: the top card stays put and the previous one follows the finger in from the right
      const all = cards()
      const prev = all[(cur.current - 1 + all.length) % all.length]
      if (!d.pulled) {
        settle(prev)
        d.pulled = prev
        prev.style.transition = 'none'
        prev.style.visibility = 'visible'
        prev.style.opacity = '1'
        prev.style.zIndex = '5'
      }
      const x = Math.max(width + 20 + dx * 1.7, 0)
      prev.style.transform = `translate3d(${x}px, ${dy * 0.2}px, 0) rotate(${(x / width) * 12}deg)`
      layout(-share, false, prev)
      return
    }
    d.pulled = null
    // Tilts like a real card: the other way round when it is held near the bottom
    const tilt = (dx / width) * 13 * (d.low ? -1 : 1)
    top.style.transition = 'none'
    top.style.transform = `translate3d(${dx}px, ${dy * 0.2}px, 0) rotate(${tilt}deg)`
    layout(share, false)
  }

  function onPointerEnd(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    if (!d.locked) return
    // Only the click this release may cause is blocked, not a later one (screen readers click without a pointer)
    setTimeout(() => (swiped.current = false), 60)
    const first = d.trail[0]
    const speed = (e.clientX - first.x) / Math.max(e.timeStamp - first.t, 1) // px per ms
    const far = Math.abs(d.dx) > window.innerWidth * 0.24
    const flick = Math.abs(speed) > 0.4 && Math.abs(d.dx) > 20 && speed * d.dx > 0
    const go = e.type === 'pointerup' && (far || flick)
    if (d.pulled) {
      if (go) {
        cur.current = cards().indexOf(d.pulled)
        setIndex(cur.current)
      } else sendOff(d.pulled, 0)
      layout(0, true)
    } else if (go) next((e.clientY - d.y) * 0.4)
    else layout(0, true)
  }

  /** Letting go of a swipe over a link or button must not press it. */
  function onClickCapture(e: MouseEvent) {
    if (!swiped.current) return
    swiped.current = false
    e.preventDefault()
    e.stopPropagation()
  }

  return (
    <div className="swipe" role="group" aria-label={label}>
      <div
        ref={stage}
        className={`swipe-stage ${className}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onClickCapture={onClickCapture}
        onDragStart={(e) => e.preventDefault()}
      >
        {items.map((it) => (
          <div key={it.key} className="swipe-item">
            {it.node}
          </div>
        ))}
      </div>
      {n > 1 && (
        <div className="swipe-nav">
          <button type="button" aria-label="การ์ดก่อนหน้า" onClick={() => { touched.current = true; back() }}>
            <IconBack size={20} />
          </button>
          <div className="swipe-pos">
            <span className="dots" aria-hidden="true">
              {items.map((it, i) => (
                <i key={it.key} className={i === index ? 'on' : undefined} />
              ))}
            </span>
            <span className="count" aria-live="polite">
              <span className="sr-only">การ์ดที่ </span>
              {index + 1} / {n}
            </span>
          </div>
          <button type="button" className="fwd" aria-label="การ์ดถัดไป" onClick={() => { touched.current = true; next() }}>
            <IconArrowRight size={20} />
          </button>
        </div>
      )}
    </div>
  )
}
