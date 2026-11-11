import Link from 'next/link'
import Image from 'next/image'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import Crumbs from '@/components/Crumbs'
import DeckAutoDownload from '@/components/DeckAutoDownload'
import { IconDownload, IconEye, IconLock } from '@/components/icons'
import { getViewer } from '@/lib/auth'
import { canSee } from '@/lib/features'
import { fileSizeLabel, getDeckBySlug, isEmbedded, previewUrl } from '@/lib/data/decks'
import { adminClient } from '@/lib/supabase/admin'
import { after } from 'next/server'
import { formatNumber } from '@/lib/format'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: PageProps<'/decks/[slug]'>): Promise<Metadata> {
  const viewer = await getViewer()
  if (!canSee('decks', viewer)) return { title: 'ไม่พบหน้านี้', robots: { index: false } }
  const deck = await getDeckBySlug(decodeURIComponent((await params).slug), viewer?.profile.role === 'admin')
  if (!deck) return { title: 'คลัง Pitch Deck' }
  const cover = deck.preview_paths[0]
  return {
    title: `${deck.title} — Pitch Deck`,
    description: deck.summary || `Pitch Deck ของ ${deck.company} ดูตัวอย่างฟรีที่ Mahidol Startup Club`,
    openGraph: cover ? { images: [{ url: previewUrl(cover) }] } : undefined,
  }
}

export default async function DeckPage({ params, searchParams }: PageProps<'/decks/[slug]'>) {
  const viewer = await getViewer()
  if (!canSee('decks', viewer)) notFound()
  const slug = decodeURIComponent((await params).slug)
  const deck = await getDeckBySlug(slug, viewer?.profile.role === 'admin')
  if (!deck) notFound()
  const embedded = isEmbedded(deck)
  const wantsDownload = (await searchParams).download === '1'
  const downloadHref = `/decks/${encodeURIComponent(deck.slug)}/download`
  const deckPath = `/decks/${encodeURIComponent(deck.slug)}`
  const loginHref = `/login?next=${encodeURIComponent(embedded ? deckPath : `${deckPath}?download=1`)}`
  const locked = Math.max(0, deck.page_count - deck.preview_paths.length)
  // Embedded decks: count the members who opened the full deck (same counter as downloads).
  if (embedded && viewer && !viewer.profile.is_suspended) {
    const [deckId, userId] = [deck.id, viewer.userId]
    after(() => adminClient().rpc('record_deck_download', { p_deck: deckId, p_user: userId }))
  }
  const lessons = (deck.lessons || '')
    .split('\n')
    // strip "- ", "• ", "1. " markers — but keep a line that starts with a number ("85% …")
    .map((l) => l.replace(/^\s*(?:[-•*]|\d+[.)])\s+/, '').trim())
    .filter(Boolean)

  const cta = !viewer ? (
    <Link href={loginHref} className="btn btn-primary btn-pill btn-block">
      <IconLock size={18} /> {embedded ? 'สมัครฟรีเพื่อดูฉบับเต็ม' : 'สมัครฟรีเพื่อดาวน์โหลด'}
    </Link>
  ) : embedded ? (
    <a href="#deck-viewer" className="btn btn-primary btn-pill btn-block">
      <IconEye size={18} /> ดูฉบับเต็ม ({deck.page_count} หน้า)
    </a>
  ) : (
    <a href={downloadHref} className="btn btn-primary btn-pill btn-block">
      <IconDownload size={18} /> ดาวน์โหลด PDF ({deck.page_count} หน้า)
    </a>
  )

  return (
    <div className="bg-soft">
      {viewer && wantsDownload && !embedded && <DeckAutoDownload href={downloadHref} />}
      <section className="page-head">
        <div className="inner" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 14 }}>
          <Crumbs smart back="/decks" trail={[{ label: 'คลัง Pitch Deck', href: '/decks' }, { label: deck.company }]} />
          <div className="row wrap" style={{ gap: 6 }}>
            {deck.status === 'draft' && <span className="tag tag-grey">ฉบับร่าง (แอดมินเห็นเท่านั้น)</span>}
            {deck.industry && <span className="tag tag-blue">{deck.industry}</span>}
            {deck.stage && <span className="tag tag-yellow">{deck.stage}</span>}
            {deck.year && <span className="tag tag-outline">{deck.year}</span>}
          </div>
          <h1>{deck.title}</h1>
          {deck.summary && <p className="lead" style={{ maxWidth: 760 }}>{deck.summary}</p>}
        </div>
      </section>

      <div className={`container deck-page ${embedded ? 'embedded' : ''}`}>
        <div className="deck-pages">
          {embedded ? (
            // Same frame for everyone; members get the deck, visitors the cover with a sign-in bar.
            <div id="deck-viewer" className="deck-embed">
              <div className="deck-embed-frame">
                {viewer ? (
                  <iframe src={deck.embed_url!} title={deck.title} allow="fullscreen" allowFullScreen loading="lazy" referrerPolicy="strict-origin-when-cross-origin" />
                ) : (
                  <div className="deck-embed-locked">
                    {deck.preview_paths[0] && <Image src={previewUrl(deck.preview_paths[0])} alt={`หน้าปก ${deck.title}`} width={1280} height={720} sizes="(max-width: 900px) 100vw, 780px" priority className="cover" />}
                    <div className="bar">
                      <span className="msg">
                        <IconLock size={18} /> เข้าสู่ระบบเพื่อดูอีก {locked} หน้า
                      </span>
                      <Link href={loginHref} className="btn btn-primary btn-pill btn-sm">
                        เข้าสู่ระบบ
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <>
              {deck.preview_paths.map((p, i) => (
                <figure key={p} className="deck-page-img">
                  <Image src={previewUrl(p)} alt={`${deck.title} หน้า ${i + 1}`} width={1280} height={720} sizes="(max-width: 900px) 100vw, 760px" priority={i === 0} />
                  <figcaption>หน้า {i + 1}</figcaption>
                </figure>
              ))}
              {locked > 0 && (
                <div className="deck-locked">
                  {deck.teaser_path && <Image src={previewUrl(deck.teaser_path)} alt="" width={640} height={360} className="deck-teaser" aria-hidden="true" />}
                  <div className="deck-locked-body">
                    <span className="deck-lock-ic">
                      <IconLock size={26} />
                    </span>
                    <strong>อีก {locked} หน้า{viewer ? '' : ' สำหรับสมาชิก'}</strong>
                    <span>{viewer ? 'ดาวน์โหลดเพื่อดูฉบับเต็ม' : 'สมัครสมาชิกฟรี แล้วดาวน์โหลดฉบับเต็มได้ทันที'}</span>
                    <div style={{ width: 'min(320px, 100%)' }}>{cta}</div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <aside className="deck-side">
          <section className="panel side">
            <h2>{deck.company}</h2>
            {deck.raised && <span className="deck-raised" style={{ fontSize: 16 }}>{deck.raised}</span>}
            <dl className="deck-facts">
              <div>
                <dt>จำนวนหน้า</dt>
                <dd>{deck.page_count} หน้า</dd>
              </div>
              <div>
                <dt>{embedded ? 'รูปแบบ' : 'ขนาดไฟล์'}</dt>
                <dd>{embedded ? 'ดูออนไลน์' : `PDF · ${fileSizeLabel(deck.file_size)}`}</dd>
              </div>
              {deck.download_count > 0 && (
                <div>
                  <dt>{embedded ? 'สมาชิกเปิดดูแล้ว' : 'ดาวน์โหลดแล้ว'}</dt>
                  <dd>{formatNumber(deck.download_count)} คน</dd>
                </div>
              )}
            </dl>
            {cta}
            {!viewer && <span className="muted" style={{ fontSize: 13, textAlign: 'center' }}>ฟรี · ใช้ Google หรืออีเมล ไม่ถึง 1 นาที</span>}
          </section>

          {lessons.length > 0 && (
            <section className="panel side">
              <h2>จุดเด่นที่ควรดู</h2>
              <ul className="deck-lessons">
                {lessons.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            </section>
          )}

        </aside>
      </div>
    </div>
  )
}
