import Link from 'next/link'
import type { Metadata } from 'next'
import WeeklyActions from '@/components/admin/WeeklyActions'
import { requireAdmin } from '@/lib/auth'
import { featureState, getReleases } from '@/lib/features'
import { effectiveLaunch } from '@/lib/release-logic'
import { thaiDate, thaiDeadline } from '@/lib/format'
import { CATEGORIES } from '@/lib/constants'
import { MAX_EVENT_SLIDES, addDays, closingInWeek, mondayOf, parseSpan, parseWeek, slideCount, upcomingMonday, weekOf, weeklyCaption, weeklyToday } from '@/lib/weekly'

export const metadata: Metadata = { title: 'สไลด์ IG ประจำสัปดาห์' }
export const dynamic = 'force-dynamic'

export default async function AdminWeeklyPage({ searchParams }: PageProps<'/admin/weekly'>) {
  await requireAdmin()
  const sp = await searchParams
  const today = weeklyToday()
  const week = weekOf(parseWeek(sp.week, today), parseSpan(sp.weeks))
  const events = await closingInWeek(week)
  const total = slideCount(events)
  // Link /weekly in the caption when the page will be open by the posting Monday 09:00 — live now,
  // or approved and opening by then (issue #1 is made on Sat 9 Jan, before the page opens on the 11th).
  const weeklyState = await featureState('weekly')
  const weeklyOpensAt = effectiveLaunch('weekly', (await getReleases())?.find((r) => r.key === 'weekly')?.launch_at)
  const weeklyPage = weeklyState === 'live' || (weeklyState === 'scheduled' && weeklyOpensAt !== null && weeklyOpensAt <= week.start + 9 * 3_600_000)
  const q = `week=${week.monday}&weeks=${week.weeks}`
  // New URLs on every visit: the slides show the latest data, never a cached copy.
  const stamp = Date.now().toString(36)
  const src = (n: number) => `/api/admin/weekly/slide?${q}&n=${n}&t=${stamp}`
  // Quick picks: this week (when it isn't Monday), the coming post, and the one after.
  const next = upcomingMonday(today)
  const picks = [...new Set([mondayOf(today), next, addDays(next, 7)])].map((m) => {
    const w = weekOf(m)
    const name = m === next ? (m === today ? 'โพสต์วันนี้' : 'โพสต์จันทร์นี้') : m < next ? 'สัปดาห์ที่เริ่มแล้ว' : 'สัปดาห์ถัดไป'
    return { monday: m, name, label: w.label }
  })
  const begun = week.monday <= today

  return (
    <>
      <div className="admin-top">
        <div>
          <span className="kicker" style={{ color: 'var(--orange)' }}>MSC WEEKLY OPPORTUNITIES · โพสต์ทุกวันจันทร์</span>
          <h1>สไลด์ IG “งานแข่งปิดรับ”</h1>
          <p className="muted" style={{ margin: '4px 0 0', fontSize: 15 }}>
            เลือกสัปดาห์ที่จะโพสต์ ระบบดึงงานที่เผยแพร่อยู่และปิดรับในสัปดาห์นั้น (จันทร์ 00:00 – อาทิตย์ 23:59 เวลาไทย) มาทำเป็นสไลด์ 1080×1350 พร้อมแคปชัน — ช่วงวันเดียวกับหน้า /weekly บนเว็บ
          </p>
        </div>
      </div>

      <section className="panel weekly-pick" aria-label="สัปดาห์ที่จะโพสต์">
        <div className="row wrap" style={{ gap: 10, alignItems: 'flex-end' }}>
          <div role="tablist" aria-label="สัปดาห์" className="segmented weekly-weeks">
            {picks.map((p) => (
              <Link key={p.monday} href={`/admin/weekly?week=${p.monday}&weeks=${week.weeks}`} role="tab" aria-selected={week.monday === p.monday}>
                <span style={{ fontWeight: 600 }}>{p.name}</span>
                <span className="muted" style={{ fontSize: 12, fontWeight: 400 }}>
                  {p.label}
                </span>
              </Link>
            ))}
          </div>
          <form action="/admin/weekly" className="row" style={{ gap: 8, alignItems: 'flex-end' }}>
            <label className="rel-field" style={{ minWidth: 0, flex: 'none' }}>
              <span>หรือเลือกวันไหนก็ได้ในสัปดาห์นั้น</span>
              <input type="date" name="week" defaultValue={week.monday} className="input" />
            </label>
            <input type="hidden" name="weeks" value={week.weeks} />
            <button type="submit" className="btn btn-outline btn-sm">
              เลือก
            </button>
          </form>
        </div>
        <div className="row wrap" style={{ justifyContent: 'space-between', gap: 12 }}>
          <div role="tablist" aria-label="ช่วงเวลา" className="segmented">
            {([1, 2] as const).map((n) => (
              <Link key={n} href={`/admin/weekly?week=${week.monday}&weeks=${n}`} role="tab" aria-selected={week.weeks === n}>
                {n === 1 ? '1 สัปดาห์ (โพสต์วันจันทร์)' : '2 สัปดาห์'}
              </Link>
            ))}
          </div>
          <span className="muted" style={{ fontSize: 14 }}>
            {events.length} งาน · {total} สไลด์
            {events.length > MAX_EVENT_SLIDES && ` (IG รับได้ 20 รูป — แสดง ${MAX_EVENT_SLIDES} งานแรก)`}
          </span>
        </div>
        <p className="weekly-for" role="status">
          {week.weeks === 1 && week.issue ? <strong>MSC Weekly #{week.issue}</strong> : <strong>สไลด์งานแข่ง</strong>} · โพสต์วันจันทร์ที่ {thaiDate(week.monday)} · งานที่ปิดรับ{' '}
          {week.label}
          {begun && ' · สัปดาห์นี้เริ่มแล้ว: ไม่รวมงานที่ปิดไปแล้ว และป้าย “อีก N วัน” นับจากวันนี้'}
        </p>
        <p className="muted" style={{ margin: 0, fontSize: 13 }}>
          ทำล่วงหน้าได้ (เช่น วันเสาร์) — ข้อมูลอาจเปลี่ยนถ้ามีคนเพิ่ม/แก้งานหลังจากนั้น เช้าวันจันทร์ก่อนโพสต์ให้เปิดหน้านี้ที่สัปดาห์เดิมอีกครั้ง ถ้าจำนวนงานหรือรายชื่อเปลี่ยน ให้ดาวน์โหลดชุดใหม่
        </p>
      </section>

      {events.length === 0 ? (
        <div className="empty">
          <h3>ไม่มีงานที่ปิดรับในช่วงนี้</h3>
          <p style={{ margin: 0 }}>ลองเลือก “2 สัปดาห์” หรือเพิ่มงานใหม่ใน “งานแข่ง &amp; ทุน”</p>
          <Link href="/admin/events" className="btn btn-primary btn-pill">
            ไปที่งานแข่ง &amp; ทุน
          </Link>
        </div>
      ) : (
        <>
          <WeeklyActions query={q} total={total} caption={weeklyCaption(events, week, { weeklyPage })} stamp={stamp} />

          <div className="weekly-grid">
            {Array.from({ length: total }, (_, n) => (
              <figure key={n} className="weekly-slide">
                {/* eslint-disable-next-line @next/next/no-img-element -- generated PNG, already the final size */}
                <img src={src(n)} alt={`สไลด์ ${n + 1}`} loading={n < 4 ? 'eager' : 'lazy'} width={1080} height={1350} />
                <figcaption>
                  <span>
                    {n + 1}. {n === 0 ? 'ปก' : n === total - 1 ? 'ปิดท้าย' : events[n - 1]?.title}
                  </span>
                  <a href={`/api/admin/weekly/slide?${q}&n=${n}&download=1`} download className="btn btn-outline btn-sm">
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
