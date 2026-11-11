import Link from 'next/link'
import Image from 'next/image'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { IconDownload, IconFile, IconLock } from '@/components/icons'
import { getViewer } from '@/lib/auth'
import { canSee } from '@/lib/features'
import { isEmbedded, listPublishedDecks, previewUrl } from '@/lib/data/decks'

export async function generateMetadata(): Promise<Metadata> {
  // Before launch, people who can't see the library get a plain 404 — no title that names it.
  if (!canSee('decks', await getViewer())) return { title: 'ไม่พบหน้านี้', robots: { index: false } }
  return {
    title: 'คลัง Pitch Deck',
    description: 'รวม Pitch Deck จากสตาร์ตอัพที่ระดมทุนสำเร็จ ดูตัวอย่างได้ฟรี สมัครสมาชิกเพื่อดาวน์โหลดฉบับเต็ม',
  }
}

export default async function DecksPage({ searchParams }: PageProps<'/decks'>) {
  const viewer = await getViewer()
  if (!canSee('decks', viewer)) notFound()
  const sp = await searchParams
  const industry = typeof sp.industry === 'string' ? sp.industry : ''
  const all = await listPublishedDecks()
  const industries = [...new Set(all.map((d) => d.industry).filter((x): x is string => Boolean(x)))].sort((a, b) => a.localeCompare(b, 'th'))
  const decks = industry ? all.filter((d) => d.industry === industry) : all

  return (
    <div className="bg-soft">
      <section className="page-head">
        <div className="inner" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 14 }}>
          <span className="tag tag-yellow" style={{ alignSelf: 'flex-start' }}>
            ใหม่ · คลังความรู้
          </span>
          <h1>คลัง Pitch Deck</h1>
          <p className="lead" style={{ maxWidth: 720 }}>
            เด็คจริงจากสตาร์ตอัพที่ระดมทุนสำเร็จ พร้อมสรุปภาษาไทยว่าแต่ละเด็คเล่าเรื่องเก่งตรงไหน
            {viewer ? ' — เปิดดูฉบับเต็มได้ทุกเด็ค' : ' — สมัครสมาชิก (ฟรี) เพื่อเปิดดูฉบับเต็ม'}
          </p>
          {!viewer && (
            <div className="row wrap" style={{ gap: 10 }}>
              <Link href="/login?next=%2Fdecks" className="btn btn-primary btn-pill">
                สมัครฟรี / เข้าสู่ระบบ
              </Link>
              <span className="muted" style={{ fontSize: 14 }}>
                ใช้ Google หรืออีเมลมหาลัย ไม่ถึง 1 นาที
              </span>
            </div>
          )}
        </div>
      </section>

      <div className="container" style={{ paddingTop: 28, paddingBottom: 96 }}>
        {industries.length > 1 && (
          <div role="tablist" aria-label="อุตสาหกรรม" className="segmented" style={{ marginBottom: 24 }}>
            <Link href="/decks" role="tab" aria-selected={!industry} scroll={false}>
              ทั้งหมด <span className="n">{all.length}</span>
            </Link>
            {industries.map((i) => (
              <Link key={i} href={`/decks?industry=${encodeURIComponent(i)}`} role="tab" aria-selected={industry === i} scroll={false}>
                {i}
              </Link>
            ))}
          </div>
        )}

        {decks.length === 0 ? (
          <div className="empty">
            <h3>ยังไม่มี Pitch Deck</h3>
            <p style={{ margin: 0 }}>ทีมชมรมกำลังรวบรวม — กลับมาดูเร็วๆ นี้</p>
          </div>
        ) : (
          <div className="grid-decks">
            {decks.map((d) => (
              <Link key={d.id} href={`/decks/${d.slug}`} className="deck-card">
                <span className="deck-cover">
                  {d.preview_paths[0] ? (
                    <Image src={previewUrl(d.preview_paths[0])} alt={`หน้าปก ${d.title}`} width={640} height={360} sizes="(max-width: 640px) 100vw, 360px" />
                  ) : (
                    <span className="deck-cover-empty">
                      <IconFile size={36} />
                    </span>
                  )}
                  {d.featured && <span className="tag tag-club deck-badge">แนะนำ</span>}
                </span>
                <span className="deck-body">
                  <span className="row wrap" style={{ gap: 6 }}>
                    {d.industry && <span className="tag tag-blue tag-sm">{d.industry}</span>}
                    {d.stage && <span className="tag tag-yellow tag-sm">{d.stage}</span>}
                  </span>
                  <span className="deck-title">{d.title}</span>
                  {d.raised && <span className="deck-raised">{d.raised}</span>}
                  {d.summary && <span className="deck-summary">{d.summary}</span>}
                  <span className="deck-meta">
                    <span>{d.page_count} หน้า{d.year ? ` · ${d.year}` : ''}</span>
                    <span className="row" style={{ gap: 4 }}>
                      {viewer ? <IconDownload size={14} /> : <IconLock size={14} />}
                      {isEmbedded(d) ? (viewer ? 'ดูฉบับเต็มได้' : 'สมัครเพื่อดูฉบับเต็ม') : viewer ? 'ดาวน์โหลดได้' : 'สมัครเพื่อดาวน์โหลด'}
                    </span>
                  </span>
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
