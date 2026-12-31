import Link from 'next/link'
import Image from 'next/image'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { IconDownload, IconFile, IconLock } from '@/components/icons'
import { getViewer } from '@/lib/auth'
import { HIDDEN_METADATA, canOpen } from '@/lib/features'
import { isEmbedded, listPublishedDecks, previewUrls } from '@/lib/data/decks'

const STAGE_ORDER = ['Pre-seed', 'Seed', 'Series A', 'Series B', 'Series C']

export async function generateMetadata(): Promise<Metadata> {
  // Before launch, people who can't see the library get a plain 404 — no title that names it.
  if (!(await canOpen('decks', await getViewer()))) return HIDDEN_METADATA
  return {
    title: 'คลัง Pitch Deck',
    description: 'รวม Pitch Deck จากสตาร์ตอัพที่ระดมทุนสำเร็จ ดูตัวอย่างได้ฟรี สมัครสมาชิกเพื่อดาวน์โหลดฉบับเต็ม',
  }
}

export default async function DecksPage({ searchParams }: PageProps<'/decks'>) {
  const viewer = await getViewer()
  if (!(await canOpen('decks', viewer))) notFound()
  const sp = await searchParams
  const industry = typeof sp.industry === 'string' ? sp.industry : ''
  const stage = typeof sp.stage === 'string' ? sp.stage : ''
  const q = typeof sp.q === 'string' ? sp.q.trim().slice(0, 80) : ''
  const all = await listPublishedDecks()
  const industries = [...new Set(all.map((d) => d.industry).filter((x): x is string => Boolean(x)))].sort((a, b) => a.localeCompare(b, 'th'))
  const stages = STAGE_ORDER.filter((s) => all.some((d) => d.stage === s)).concat(
    [...new Set(all.map((d) => d.stage).filter((x): x is string => Boolean(x) && !STAGE_ORDER.includes(x as string)))].sort(),
  )
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean)
  const decks = all.filter(
    (d) =>
      (!industry || d.industry === industry) &&
      (!stage || d.stage === stage) &&
      terms.every((t) => [d.title, d.company, d.summary, d.lessons, d.industry, d.stage, d.raised, d.year].join(' ').toLowerCase().includes(t)),
  )
  const covers = await previewUrls(decks.map((d) => d.preview_paths[0]))
  const href = (patch: Record<string, string>) => {
    const p = new URLSearchParams({ ...(q ? { q } : {}), ...(industry ? { industry } : {}), ...(stage ? { stage } : {}), ...patch })
    for (const [k, v] of [...p.entries()]) if (!v) p.delete(k)
    const s = p.toString()
    return s ? `/decks?${s}` : '/decks'
  }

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
        <form action="/decks" method="get" role="search" className="deck-search">
          {industry && <input type="hidden" name="industry" value={industry} />}
          {stage && <input type="hidden" name="stage" value={stage} />}
          <input type="search" name="q" defaultValue={q} placeholder="ค้นหาเด็ค เช่น HealthTech, Seed, ตลาด, Business Model" aria-label="ค้นหา Pitch Deck" className="input" maxLength={80} />
          <button type="submit" className="btn btn-primary">
            ค้นหา
          </button>
        </form>

        {industries.length > 1 && (
          <div role="tablist" aria-label="อุตสาหกรรม" className="segmented" style={{ marginBottom: 12 }}>
            <Link href={href({ industry: '' })} role="tab" aria-selected={!industry} scroll={false}>
              ทุกอุตสาหกรรม <span className="n">{all.length}</span>
            </Link>
            {industries.map((i) => (
              <Link key={i} href={href({ industry: i })} role="tab" aria-selected={industry === i} scroll={false}>
                {i}
              </Link>
            ))}
          </div>
        )}
        {stages.length > 1 && (
          <div role="tablist" aria-label="ระยะธุรกิจ" className="segmented" style={{ marginBottom: 24 }}>
            <Link href={href({ stage: '' })} role="tab" aria-selected={!stage} scroll={false}>
              ทุกระยะ
            </Link>
            {stages.map((s) => (
              <Link key={s} href={href({ stage: s })} role="tab" aria-selected={stage === s} scroll={false}>
                {s}
              </Link>
            ))}
          </div>
        )}
        {(q || industry || stage) && (
          <p className="muted" style={{ margin: '0 0 16px', fontSize: 14 }}>
            พบ {decks.length} เด็ค{q ? ` สำหรับ “${q}”` : ''} · <Link href="/decks">ล้างตัวกรอง</Link>
          </p>
        )}

        {decks.length === 0 ? (
          <div className="empty">
            <h3>{all.length ? 'ไม่พบเด็คที่ตรงกับการค้นหา' : 'ยังไม่มี Pitch Deck'}</h3>
            <p style={{ margin: 0 }}>{all.length ? 'ลองคำอื่น หรือล้างตัวกรอง' : 'ทีมชมรมกำลังรวบรวม — กลับมาดูเร็วๆ นี้'}</p>
            {all.length > 0 && (
              <Link href="/decks" className="btn btn-outline btn-pill">
                ดูเด็คทั้งหมด
              </Link>
            )}
          </div>
        ) : (
          <div className="grid-decks">
            {decks.map((d) => (
              <Link key={d.id} href={`/decks/${d.slug}`} className="deck-card">
                <span className="deck-cover">
                  {d.preview_paths[0] && covers.has(d.preview_paths[0]) ? (
                    <Image src={covers.get(d.preview_paths[0])!} alt={`หน้าปก ${d.title}`} width={640} height={360} sizes="(max-width: 640px) 100vw, 360px" />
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
