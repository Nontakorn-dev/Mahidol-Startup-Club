'use client'
import Link from 'next/link'
import { useState, useTransition } from 'react'
import { setFeature } from '@/app/actions/releases'
import type { FeatureKey } from '@/lib/release-logic'

export type SwitchState = 'on' | 'waiting' | 'off'

/**
 * Fortune applies on tap. For other features, a change that everyone sees at once (opening now, closing something
 * open) is confirmed in place; the rest applies on the tap.
 */
export default function FeatureSwitch({
  featureKey,
  label,
  description,
  href,
  state,
  opensAt,
}: {
  featureKey: FeatureKey
  label: string
  description: string
  href: string
  state: SwitchState
  /** Day and time it opens, when that is still ahead. */
  opensAt: string | null
}) {
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const manual = featureKey === 'fortune'
  const on = state !== 'off'

  const apply = () => {
    setAsking(false)
    setError(null)
    start(async () => {
      const r = await setFeature(featureKey, !on)
      if (r.error) setError(r.error)
    })
  }
  const tap = () => {
    const everyoneSees = state === 'on' || (state === 'off' && !opensAt)
    if (!manual && everyoneSees) setAsking((a) => !a)
    else apply()
  }

  return (
    <section className="panel fsw" id={`feature-${featureKey}`} aria-busy={pending}>
      <div className="top">
        <div className="tx">
          <h2>{label}</h2>
          <p>{description}</p>
        </div>
        <button type="button" role="switch" aria-checked={on} aria-label={`เปิดให้ผู้ใช้เห็น: ${label}`} className="sw" onClick={tap} disabled={pending}>
          <i />
        </button>
      </div>
      <div className="foot">
        <p className={`st ${state}`} role="status">
          {pending
            ? 'กำลังบันทึก…'
            : state === 'on'
              ? manual ? 'เปิดอยู่ ทุกคนเล่นได้ทันทีโดยไม่ต้องเข้าสู่ระบบ' : 'เปิดอยู่ ทุกคนเห็นแล้ว'
              : state === 'waiting'
                ? `ตั้งเปิดไว้แล้ว จะเปิดให้ทุกคนเองวันที่ ${opensAt}`
                : opensAt
                  ? `ปิดอยู่ ผู้ใช้ไม่เห็น ถ้าเปิดสวิตช์ จะเริ่มให้ทุกคนเห็นวันที่ ${opensAt}`
                  : manual ? 'ปิดอยู่ เฉพาะแอดมินดูตัวอย่างได้ เปิดสวิตช์แล้วทุกคนจะเห็นทันที' : 'ปิดอยู่ ผู้ใช้ไม่เห็น'}
        </p>
        <Link href={href} target="_blank">
          {manual && !on ? 'ดูตัวอย่าง' : 'ดูหน้านี้'}
        </Link>
      </div>
      {asking && (
        <div className="ask">
          <p>{on ? 'ปิดแล้วผู้ใช้จะไม่เห็นทันที เปิดใหม่ได้ทุกเมื่อ' : 'เปิดแล้วทุกคนจะเห็นทันที ปิดได้ทุกเมื่อ'}</p>
          <button type="button" className={on ? 'btn btn-danger btn-sm' : 'btn btn-primary btn-sm'} onClick={apply}>
            {on ? 'ปิดเลย' : 'เปิดเลย'}
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setAsking(false)}>
            ยกเลิก
          </button>
        </div>
      )}
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
