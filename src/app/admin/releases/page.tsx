import type { Metadata } from 'next'
import FeatureSwitch, { type SwitchState } from '@/components/admin/FeatureSwitch'
import { requireAdmin } from '@/lib/auth'
import { adminClient } from '@/lib/supabase/admin'
import { FEATURES, envLaunched, getReleases } from '@/lib/features'
import { effectiveLaunch, releaseNow, releaseState, switchPatch } from '@/lib/release-logic'
import { adminTime, formatNumber, todayBangkok } from '@/lib/format'

export const metadata: Metadata = { title: 'เปิด-ปิดฟีเจอร์' }
export const dynamic = 'force-dynamic'

/** "2 ม.ค. 2570 เวลา 00:00 น." */
function thaiDateTime(ms: number): string {
  const d = new Date(ms + 7 * 3_600_000)
  const months = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.']
  return `${d.getUTCDate()} ${months[d.getUTCMonth()]} ${d.getUTCFullYear() + 543} เวลา ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')} น.`
}

/** The anonymous campaign counters, summed into what an organiser wants to know. */
const NUMBERS: [string, RegExp][] = [
  ['เขย่าเซียมซี', /^fortune\.draw$/],
  ['กดเล่นจาก pop-up', /^cta\.fortune_popup$/],
  ['บันทึกหรือแชร์การ์ดเซียมซี', /^(fortune\.card\.download|share\.(native|line|copy|download)\.fortune)$/],
  ['บันทึกหรือแชร์การ์ดโปรไฟล์และประกาศ', /^(cards\.download\.\w+|share\.(native|line|copy|download)\.(profile|team|cofounder|seeker))$/],
]

const DID: Record<string, string> = {
  'release.on': 'เปิด', 'release.launch_now': 'เปิด', 'release.approve': 'เปิด', 'release.resume': 'เปิด',
  'release.off': 'ปิด', 'release.kill': 'ปิด', 'release.revoke': 'ปิด', 'release.schedule': 'เปลี่ยนวันเปิดของ',
}

export default async function AdminReleasesPage() {
  await requireAdmin()
  const db = adminClient()
  const [rows, logs, metrics] = await Promise.all([
    getReleases(),
    db
      .from('admin_audit_log')
      .select('action, target_id, created_at, actor:profiles(first_name, last_name)')
      .like('action', 'release.%')
      .order('created_at', { ascending: false })
      .limit(10)
      .then((r) => r.data || []),
    db
      .from('campaign_metrics')
      .select('day, metric, count')
      .gte('day', '2026-12-01')
      .order('day', { ascending: false })
      .limit(2000)
      .then((r) => (r.data || []) as { day: string; metric: string; count: number }[]),
  ])
  const now = releaseNow()
  const today = todayBangkok()
  const forced = envLaunched()
  const items = FEATURES.filter((f) => !f.parked).map((f) => {
    const row = rows?.find((r) => r.key === f.key)
    const live = releaseState(f.key, row, forced.has(f.key), now)
    const state: SwitchState = live === 'live' ? 'on' : live === 'scheduled' ? 'waiting' : 'off'
    const launchAt = row?.launch_at
    // Off: the moment it would open if it were switched on now.
    const at = effectiveLaunch(f.key, state === 'off' ? switchPatch(f.key, true, launchAt, now).launch_at : launchAt)
    return { f, state, opensAt: at !== null && at > now ? thaiDateTime(at) : null }
  })
  const sum = (re: RegExp, day?: string) => metrics.reduce((n, m) => (re.test(m.metric) && (!day || m.day === day) ? n + m.count : n), 0)

  return (
    <div className="fsw-page">
      <div className="admin-top">
        <div>
          <h1>เปิด-ปิดฟีเจอร์</h1>
          <p className="muted" style={{ margin: '4px 0 0', fontSize: 15 }}>
            เปิดสวิตช์เพื่อให้ผู้ใช้เห็น ปิดเพื่อซ่อน
          </p>
        </div>
      </div>

      {rows === null ? (
        <div className="alert alert-error" role="alert">
          ตอนนี้อ่านสถานะฟีเจอร์ไม่ได้ ลองรีเฟรชหน้านี้อีกครั้ง
        </div>
      ) : (
        <div className="fsw-list">
          {items.map(({ f, state, opensAt }) => (
            <FeatureSwitch key={f.key} featureKey={f.key} label={f.label} description={f.description} href={f.href} state={state} opensAt={opensAt} />
          ))}
        </div>
      )}

      <section className="panel" style={{ gap: 10 }}>
        <h2>มีคนใช้เท่าไร</h2>
        <table className="fsw-table">
          <thead>
            <tr>
              <th />
              <th>วันนี้</th>
              <th>ทั้งหมด</th>
            </tr>
          </thead>
          <tbody>
            {NUMBERS.map(([name, re]) => (
              <tr key={name}>
                <td>{name}</td>
                <td>{formatNumber(sum(re, today))}</td>
                <td>{formatNumber(sum(re))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {logs.length > 0 && (
        <section className="panel" style={{ gap: 8 }}>
          <h2>ใครเปิด-ปิดล่าสุด</h2>
          {(logs as unknown as { action: string; target_id: string; created_at: string; actor: { first_name: string | null; last_name: string | null } | null }[]).map((l, i) => (
            <div key={i} className="fsw-log">
              <span>
                {[l.actor?.first_name, l.actor?.last_name].filter(Boolean).join(' ') || 'แอดมิน'} {DID[l.action] ?? 'แก้'}
                {FEATURES.find((f) => f.key === l.target_id)?.label ?? l.target_id}
              </span>
              <span className="muted">{adminTime(l.created_at)}</span>
            </div>
          ))}
        </section>
      )}
    </div>
  )
}
