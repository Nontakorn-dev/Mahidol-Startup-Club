import Link from 'next/link'
import type { Metadata } from 'next'
import WeeklyActions from '@/components/admin/WeeklyActions'
import { requireAdmin } from '@/lib/auth'
import { thaiDeadline } from '@/lib/format'
import { CATEGORIES } from '@/lib/constants'
import { MAX_EVENT_SLIDES, WINDOW_OPTIONS, closingSoon, parseDays, rangeLabel, slideCount, weeklyCaption } from '@/lib/weekly'

export const metadata: Metadata = { title: 'สไลด์ IG ประจำสัปดาห์' }
export const dynamic = 'force-dynamic'

export default async function AdminWeeklyPage({ searchParams }: PageProps<'/admin/weekly'>) {
  await requireAdmin()
  const days = parseDays((await searchParams).days)
  const events = await closingSoon(days)
  const total = slideCount(events)
  // New URLs on every visit: the slides show the latest data, never a cached copy.
  const stamp = Date.now().toString(36)
  const src = (n: number) => `/api/admin/weekly/slide?days=${days}&n=${n}&t=${stamp}`

  return (
    <>
      <div className="admin-top">
        <div>
          <h1>สไลด์ IG “งานแข่งปิดรับ”</h1>
          <p className="muted" style={{ margin: '4px 0 0', fontSize: 15 }}>
            ระบบดึงงานที่เผยแพร่อยู่และปิดรับช่วง {rangeLabel(days)} มาทำเป็นสไลด์ 1080×1350 พร้อมแคปชัน — ดาวน์โหลดแล้วโพสต์ได้เลย
          </p>
        </div>
      </div>

      <div className="row wrap" style={{ justifyContent: 'space-between', gap: 12 }}>
        <div role="tablist" aria-label="ช่วงเวลา" className="segmented">
          {WINDOW_OPTIONS.map((d) => (
            <Link key={d} href={`/admin/weekly?days=${d}`} role="tab" aria-selected={days === d}>
              {d === 7 ? 'ปิดใน 7 วัน' : 'ปิดใน 14 วัน'}
            </Link>
          ))}
        </div>
        <span className="muted" style={{ fontSize: 14 }}>
          {events.length} งาน · {total} สไลด์
          {events.length > MAX_EVENT_SLIDES && ` (IG รับได้ 20 รูป — แสดง ${MAX_EVENT_SLIDES} งานแรก)`}
        </span>
      </div>

      {events.length === 0 ? (
        <div className="empty">
          <h3>ไม่มีงานที่ปิดรับในช่วงนี้</h3>
          <p style={{ margin: 0 }}>ลองเลือก “ปิดใน 14 วัน” หรือเพิ่มงานใหม่ใน “งานแข่ง &amp; ทุน”</p>
          <Link href="/admin/events" className="btn btn-primary btn-pill">
            ไปที่งานแข่ง &amp; ทุน
          </Link>
        </div>
      ) : (
        <>
          <WeeklyActions days={days} total={total} caption={weeklyCaption(events, days)} stamp={stamp} />

          <div className="weekly-grid">
            {Array.from({ length: total }, (_, n) => (
              <figure key={n} className="weekly-slide">
                {/* eslint-disable-next-line @next/next/no-img-element -- generated PNG, already the final size */}
                <img src={src(n)} alt={`สไลด์ ${n + 1}`} loading={n < 4 ? 'eager' : 'lazy'} width={1080} height={1350} />
                <figcaption>
                  <span>
                    {n + 1}. {n === 0 ? 'ปก' : n === total - 1 ? 'ปิดท้าย' : events[n - 1]?.title}
                  </span>
                  <a href={`/api/admin/weekly/slide?days=${days}&n=${n}&download=1`} download className="btn btn-outline btn-sm">
                    บันทึก
                  </a>
                </figcaption>
              </figure>
            ))}
          </div>

          <section className="panel" style={{ gap: 10 }}>
            <h2>งานที่อยู่ในสไลด์</h2>
            {events.slice(0, MAX_EVENT_SLIDES).map((e, i) => (
              <div key={e.id} className="row" style={{ justifyContent: 'space-between', gap: 12, fontSize: 14, borderTop: i ? '1px solid var(--border)' : undefined, paddingTop: i ? 10 : 0 }}>
                <span style={{ minWidth: 0 }}>
                  {i + 1}. <Link href={`/admin/events/${e.id}`}>{e.title}</Link> <span className="muted">· {CATEGORIES[e.category]}</span>
                </span>
                <span className="muted" style={{ flex: 'none' }}>
                  {thaiDeadline(e)}
                </span>
              </div>
            ))}
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>
              ข้อมูลบนสไลด์ (ชื่อ, ผู้จัด, รางวัล, ผู้สมัคร, โปสเตอร์) มาจากหน้าแก้ไขงาน — แก้ที่นั่นแล้วเปิดหน้านี้ใหม่
            </p>
          </section>
        </>
      )}
    </>
  )
}
