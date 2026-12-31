import Link from 'next/link'
import Image from 'next/image'
import type { Metadata } from 'next'
import { IconEdit, IconFile, IconPlus } from '@/components/icons'
import { requireAdmin } from '@/lib/auth'
import { adminClient } from '@/lib/supabase/admin'
import { isLaunched } from '@/lib/features'
import { previewUrls } from '@/lib/data/decks'
import { adminTime, formatNumber } from '@/lib/format'
import type { PitchDeck } from '@/lib/types'

export const metadata: Metadata = { title: 'คลัง Pitch Deck' }
export const dynamic = 'force-dynamic'

export default async function AdminDecksPage() {
  await requireAdmin()
  const db = adminClient()
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString()
  const [{ data }, { count: downloads30 }] = await Promise.all([
    db.from('pitch_decks').select('*').order('created_at', { ascending: false }),
    db.from('deck_downloads').select('deck_id', { count: 'exact', head: true }).gt('first_at', since),
  ])
  const decks = (data || []) as PitchDeck[]
  const live = await isLaunched('decks')
  const covers = await previewUrls(decks.map((d) => d.preview_paths[0]))

  return (
    <>
      <div className="admin-top">
        <div>
          <h1>คลัง Pitch Deck</h1>
          <p className="muted" style={{ margin: '4px 0 0', fontSize: 15 }}>
            ทุกคนดูตัวอย่างได้ ต้องสมัครสมาชิกก่อนดาวน์โหลด — สมาชิกใหม่ที่ดาวน์โหลดใน 30 วัน: {formatNumber(downloads30 || 0)} ครั้ง
          </p>
        </div>
        <Link href="/admin/decks/new" className="btn btn-primary" style={{ minHeight: 48 }}>
          <IconPlus size={18} /> เพิ่มเด็ค
        </Link>
      </div>

      {!live && (
        <div className="alert alert-info">
          คลังเด็คปิดอยู่ ผู้ใช้ยังไม่เห็น เปิดได้ที่ <Link href="/admin/releases">เปิด-ปิดฟีเจอร์</Link>
        </div>
      )}

      {decks.length === 0 ? (
        <div className="empty">
          <h3>ยังไม่มีเด็ค</h3>
          <p style={{ margin: 0 }}>อัปโหลด PDF แล้วระบบจะทำภาพตัวอย่าง 4 หน้าแรกให้อัตโนมัติ</p>
          <Link href="/admin/decks/new" className="btn btn-primary btn-pill">
            เพิ่มเด็คแรก
          </Link>
        </div>
      ) : (
        <div className="table">
          <div style={{ minWidth: 760 }}>
            <div className="tr th" style={{ gridTemplateColumns: '2.6fr 1fr 0.9fr 0.9fr 0.7fr' }}>
              <span>เด็ค</span>
              <span>สถานะ</span>
              <span>ดาวน์โหลด</span>
              <span>เพิ่มเมื่อ</span>
              <span />
            </div>
            {decks.map((d) => (
              <div key={d.id} className="tr" style={{ gridTemplateColumns: '2.6fr 1fr 0.9fr 0.9fr 0.7fr' }}>
                <span className="row" style={{ gap: 12, minWidth: 0 }}>
                  {d.preview_paths[0] && covers.has(d.preview_paths[0]) ? (
                    <Image src={covers.get(d.preview_paths[0])!} alt="" width={96} height={54} style={{ flex: 'none', width: 96, height: 54, objectFit: 'cover', borderRadius: 8 }} />
                  ) : (
                    <span className="sq-btn" style={{ flex: 'none' }}>
                      <IconFile size={18} />
                    </span>
                  )}
                  <span className="stack" style={{ minWidth: 0, lineHeight: 1.35 }}>
                    <span style={{ fontWeight: 600 }}>{d.title}</span>
                    <span className="muted" style={{ fontSize: 13 }}>
                      {d.company} · {d.page_count} หน้า{d.featured ? ' · ปักหมุด' : ''}
                    </span>
                  </span>
                </span>
                <span>
                  <span className={`tag tag-sm ${d.status === 'published' ? 'tag-ok' : 'tag-yellow'}`}>{d.status === 'published' ? 'เผยแพร่' : 'ฉบับร่าง'}</span>
                </span>
                <span>{formatNumber(d.download_count)} คน</span>
                <span className="muted" style={{ fontSize: 13 }}>
                  {adminTime(d.created_at)}
                </span>
                <span>
                  <Link href={`/admin/decks/${d.id}`} className="sq-btn" aria-label={`แก้ไข ${d.title}`}>
                    <IconEdit size={18} />
                  </Link>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  )
}
