'use client'
import { useEffect, useRef } from 'react'

/** Frames of the cylinder from the campaign clip: 0–14 shake (loops), 15–28 one stick climbs out. */
const SHEET = { src: '/assets/fortune/cup-shake.webp', w: 296, h: 650, cols: 10, fps: 30, loop: 15, last: 27 }

export type CupMode = 'still' | 'shake' | 'rise' | 'gone'

let sheet: Promise<HTMLImageElement> | null = null
/** Fetch the frames ahead of time (during the quiz), so the first shake starts at once. */
export function loadCup() {
  sheet ??= new Promise<HTMLImageElement>((ok, fail) => {
    const im = new Image()
    im.onload = () => ok(im)
    im.onerror = () => {
      sheet = null
      fail(new Error('cup frames'))
    }
    im.src = SHEET.src
  })
  return sheet
}

/**
 * The cylinder of fortune sticks. `rise` finishes the shake it is in, lets one stick climb out and
 * calls onRisen; `gone` is the same cylinder once that stick has left.
 */
export default function FortuneCup({ mode, onRisen }: { mode: CupMode; onRisen?: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const want = useRef(mode)
  const risen = useRef(onRisen)
  want.current = mode
  risen.current = onRisen
  const moving = mode === 'shake' || mode === 'rise'

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx) return
    let raf = 0
    let off = false
    const draw = (im: HTMLImageElement, i: number) => {
      ctx.clearRect(0, 0, SHEET.w, SHEET.h)
      ctx.drawImage(im, (i % SHEET.cols) * SHEET.w, Math.floor(i / SHEET.cols) * SHEET.h, SHEET.w, SHEET.h, 0, 0, SHEET.w, SHEET.h)
    }
    if (!moving) {
      if (mode === 'gone') void loadCup().then((im) => !off && draw(im, 13), () => undefined)
      return () => {
        off = true
      }
    }
    loadCup().then(
      (im) => {
        if (off) return
        let start = performance.now()
        let climbing = false
        const step = (now: number) => {
          if (off) return
          let i = Math.floor(((now - start) / 1000) * SHEET.fps)
          if (!climbing) {
            if (want.current === 'rise' && i >= SHEET.loop) {
              climbing = true
              start = now
              i = 0
            } else i %= SHEET.loop
          }
          if (climbing) i += SHEET.loop
          draw(im, Math.min(i, SHEET.last))
          if (climbing && i >= SHEET.last) return risen.current?.()
          raf = requestAnimationFrame(step)
        }
        raf = requestAnimationFrame(step)
      },
      // No frames (offline)? The still cylinder is shaken by CSS and the draw goes on.
      () => {
        const wait = () => (off ? undefined : want.current === 'rise' ? risen.current?.() : void setTimeout(wait, 100))
        wait()
      },
    )
    return () => {
      off = true
      cancelAnimationFrame(raf)
    }
  }, [moving, mode === 'gone'])

  return (
    <div className={`ft-cup ${mode}`} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/assets/fortune/cup.webp" alt="" width={404} height={886} />
      <canvas ref={canvas} width={SHEET.w} height={SHEET.h} />
    </div>
  )
}
