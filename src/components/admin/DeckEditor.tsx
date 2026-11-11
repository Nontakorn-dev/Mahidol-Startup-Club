'use client'
import Link from 'next/link'
import { useActionState, useState } from 'react'
import { prepareDeckUpload, saveDeck } from '@/app/actions/decks'
import { createClient } from '@/lib/supabase/client'
import { DECK_FREE_PAGES, DECK_INDUSTRIES } from '@/lib/constants'
import type { PitchDeck } from '@/lib/types'
import { IconEye, IconFile } from '../icons'

type Upload = { key: string; file_size: number; page_count: number; previews: number; teaser: boolean }
type Progress = { step: 'idle' } | { step: 'reading' } | { step: 'uploading'; done: number; total: number } | { step: 'done'; thumbs: string[]; pages: number; name: string } | { step: 'error'; message: string }

const toJpeg = (canvas: HTMLCanvasElement, q = 0.85) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('แปลงรูปไม่สำเร็จ'))), 'image/jpeg', q))

/**
 * Renders the first pages of the PDF in the browser (pdf.js) as public preview images plus one
 * blurred "locked" teaser, then uploads everything straight to Storage with signed URLs.
 */
async function processPdf(file: File, onProgress: (p: Progress) => void): Promise<Upload> {
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerPort ??= new Worker(new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url), { type: 'module' })
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise
  const pages = doc.numPages
  const nPreview = Math.min(DECK_FREE_PAGES, pages)

  const render = async (n: number, width: number) => {
    const page = await doc.getPage(n)
    const base = page.getViewport({ scale: 1 })
    const viewport = page.getViewport({ scale: width / base.width })
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(viewport.width)
    canvas.height = Math.round(viewport.height)
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    await page.render({ canvas, canvasContext: ctx, viewport }).promise
    return canvas
  }

  const previews: Blob[] = []
  for (let i = 1; i <= nPreview; i++) previews.push(await toJpeg(await render(i, 1280)))
  let teaser: Blob | null = null
  if (pages > nPreview) {
    // Rendered tiny then scaled up: unreadable on purpose, but shows "there's more".
    const tiny = await render(nPreview + 1, 40)
    const big = document.createElement('canvas')
    big.width = 640
    big.height = Math.round((tiny.height / tiny.width) * 640)
    const bctx = big.getContext('2d')!
    bctx.imageSmoothingEnabled = true
    bctx.imageSmoothingQuality = 'high'
    bctx.drawImage(tiny, 0, 0, big.width, big.height)
    teaser = await toJpeg(big, 0.7)
  }
  await doc.destroy()

  const signed = await prepareDeckUpload({ size: file.size, previews: previews.length, teaser: Boolean(teaser) })
  if ('error' in signed) throw new Error(signed.error)
  const supabase = createClient()
  const jobs: [string, string, string, Blob, string][] = [
    ['decks', signed.pdf.path, signed.pdf.token, file, 'application/pdf'],
    ...previews.map((b, i): [string, string, string, Blob, string] => ['deck-previews', signed.previews[i].path, signed.previews[i].token, b, 'image/jpeg']),
    ...(teaser && signed.teaser ? [['deck-previews', signed.teaser.path, signed.teaser.token, teaser, 'image/jpeg'] as [string, string, string, Blob, string]] : []),
  ]
  let done = 0
  onProgress({ step: 'uploading', done, total: jobs.length })
  await Promise.all(
    jobs.map(async ([bucket, path, token, blob, contentType]) => {
      const { error } = await supabase.storage.from(bucket).uploadToSignedUrl(path, token, blob, { contentType })
      if (error) throw new Error('อัปโหลดไม่สำเร็จ ลองใหม่อีกครั้ง')
      onProgress({ step: 'uploading', done: ++done, total: jobs.length })
    }),
  )
  onProgress({ step: 'done', thumbs: previews.map((b) => URL.createObjectURL(b)), pages, name: file.name })
  return { key: signed.key, file_size: file.size, page_count: pages, previews: previews.length, teaser: Boolean(teaser) }
}

export default function DeckEditor({ deck, previews, saved }: { deck?: PitchDeck; previews: string[]; saved?: string }) {
  const [state, action, pending] = useActionState(saveDeck, null)
  const [upload, setUpload] = useState<Upload | null>(null)
  const [progress, setProgress] = useState<Progress>({ step: 'idle' })
  const busy = progress.step === 'reading' || progress.step === 'uploading'
  const published = deck?.status === 'published'

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (file.type !== 'application/pdf') return setProgress({ step: 'error', message: 'รองรับเฉพาะไฟล์ PDF' })
    if (file.size > 50 * 1024 * 1024) return setProgress({ step: 'error', message: 'ไฟล์ต้องไม่เกิน 50 MB — ลองบีบอัด PDF ก่อน' })
    setUpload(null)
    setProgress({ step: 'reading' })
    try {
      setUpload(await processPdf(file, setProgress))
    } catch (err) {
      setProgress({ step: 'error', message: (err as Error).message || 'อ่านไฟล์ PDF ไม่ได้' })
    }
  }

  const thumbs = progress.step === 'done' ? progress.thumbs : previews

  return (
    <form action={action} className="stack" style={{ gap: 22 }}>
      {deck && <input type="hidden" name="id" value={deck.id} />}
      {upload && <input type="hidden" name="upload" value={JSON.stringify(upload)} />}
      <div className="admin-top">
        <div>
          <Link href="/admin/decks" style={{ fontSize: 14, textDecoration: 'none' }}>
            ← คลัง Pitch Deck
          </Link>
          <h1 style={{ margin: '6px 0 0', fontSize: 28, lineHeight: 1.25 }}>{deck ? deck.title : 'เพิ่ม Pitch Deck'}</h1>
          {deck && (
            <span className="row muted" style={{ gap: 8, marginTop: 6, fontSize: 13 }}>
              <span className={`tag tag-sm ${published ? 'tag-ok' : 'tag-yellow'}`}>{published ? 'เผยแพร่แล้ว' : 'ฉบับร่าง'}</span>
              ดาวน์โหลดแล้ว {deck.download_count} คน
            </span>
          )}
        </div>
        <div className="row wrap" style={{ gap: 10 }}>
          {deck && (
            <Link href={`/decks/${deck.slug}`} target="_blank" className="btn btn-ghost btn-sm">
              <IconEye size={18} /> ดูหน้าจริง
            </Link>
          )}
          <button type="submit" name="intent" value="draft" className="btn btn-outline" disabled={pending || busy}>
            {published ? 'ย้ายเป็นฉบับร่าง' : 'บันทึกร่าง'}
          </button>
          <button type="submit" name="intent" value="publish" className="btn btn-orange" style={{ fontWeight: 700 }} disabled={pending || busy}>
            {pending ? 'กำลังบันทึก…' : published ? 'อัปเดต' : 'เผยแพร่'}
          </button>
        </div>
      </div>
      {saved && !state?.error && <div className="alert alert-ok">{saved === 'published' ? 'เผยแพร่/อัปเดตแล้ว' : 'บันทึกแล้ว'}</div>}
      {state?.error && <div className="alert alert-error">{state.error}</div>}

      <div className="sheet" style={{ borderRadius: 22 }}>
        <section style={{ padding: '24px 28px', gap: 18 }}>
          <div className="field">
            <span className="label" style={{ fontSize: 14 }}>
              ไฟล์ PDF {deck && <span className="opt">(เลือกใหม่เพื่อแทนที่ไฟล์เดิม)</span>}
            </span>
            <div className="deck-drop">
              <span className="deck-drop-ic">
                <IconFile size={26} />
              </span>
              <span className="stack" style={{ flex: 1, minWidth: 0, gap: 2, lineHeight: 1.4 }}>
                <strong style={{ fontSize: 15 }}>
                  {progress.step === 'reading'
                    ? 'กำลังอ่าน PDF และสร้างภาพตัวอย่าง…'
                    : progress.step === 'uploading'
                      ? `กำลังอัปโหลด ${progress.done}/${progress.total}…`
                      : progress.step === 'done'
                        ? `${progress.name} · ${progress.pages} หน้า — พร้อมบันทึก`
                        : deck
                          ? `ไฟล์ปัจจุบัน · ${deck.page_count} หน้า`
                          : 'เลือกไฟล์ PDF (ไม่เกิน 50 MB)'}
                </strong>
                <span className="muted" style={{ fontSize: 13 }}>
                  ระบบทำภาพ {DECK_FREE_PAGES} หน้าแรกให้ทุกคนดูได้ฟรี ส่วนไฟล์เต็มดาวน์โหลดได้เฉพาะสมาชิก
                </span>
                {progress.step === 'error' && <span style={{ color: 'var(--danger)', fontSize: 13 }}>{progress.message}</span>}
              </span>
              <label className="btn btn-outline btn-sm" style={{ cursor: busy ? 'wait' : 'pointer' }}>
                {deck || upload ? 'เปลี่ยนไฟล์' : 'เลือกไฟล์'}
                <input type="file" accept="application/pdf" onChange={onFile} disabled={busy} className="sr-only" />
              </label>
            </div>
            {thumbs.length > 0 && (
              <div className="deck-thumbs">
                {thumbs.map((t, i) => (
                  // eslint-disable-next-line @next/next/no-img-element -- local blob / storage preview
                  <img key={t} src={t} alt={`หน้า ${i + 1}`} />
                ))}
              </div>
            )}
          </div>

          <details className="deck-embed-opt" open={Boolean(deck?.embed_url)}>
            <summary>หรือ: เด็คที่เจ้าของเผยแพร่บน Pitch (แสดงผ่านลิงก์ฝัง ไม่ต้องมี PDF)</summary>
            <div className="grid-2" style={{ gap: 14, marginTop: 12 }}>
              <div className="field">
                <label htmlFor="dk-embed" style={{ fontSize: 14 }}>
                  ลิงก์ฝัง (Pitch → Share → Embed)
                </label>
                <input id="dk-embed" name="embed_url" className="input" defaultValue={deck?.embed_url ?? ''} placeholder="https://pitch.com/embed/…" pattern="https://pitch\.com/embed/[a-f0-9\-]{36}" />
              </div>
              <div className="field">
                <label htmlFor="dk-pages" style={{ fontSize: 14 }}>
                  จำนวนหน้า
                </label>
                <input id="dk-pages" name="page_count" type="number" min={1} max={500} className="input" defaultValue={deck?.embed_url ? deck.page_count : ''} />
              </div>
              <div className="field" style={{ gridColumn: '1 / -1' }}>
                <label htmlFor="dk-cover" style={{ fontSize: 14 }}>
                  รูปปก (ภาพหน้าแรกของเด็ค, ไม่เกิน 3 MB) {deck?.embed_url && <span className="opt">เว้นว่างเพื่อใช้รูปเดิม</span>}
                </label>
                <input id="dk-cover" name="cover" type="file" accept="image/jpeg,image/png,image/webp" className="input" />
              </div>
            </div>
            <p className="help muted" style={{ margin: '8px 0 0', fontSize: 13 }}>
              ใช้เมื่อเจ้าของเปิดให้ดูออนไลน์อย่างเดียว — สมาชิกเปิดดูฉบับเต็มบนเว็บเรา ไฟล์ยังอยู่กับเจ้าของ
            </p>
          </details>

          <div className="grid-2" style={{ gap: 14 }}>
            <div className="field">
              <label htmlFor="dk-title" style={{ fontSize: 14 }}>
                ชื่อเด็ค
              </label>
              <input id="dk-title" name="title" className="input" defaultValue={deck?.title} maxLength={120} required placeholder="เช่น Airbnb Pitch Deck (2009)" />
            </div>
            <div className="field">
              <label htmlFor="dk-co" style={{ fontSize: 14 }}>
                บริษัท / สตาร์ตอัพ
              </label>
              <input id="dk-co" name="company" className="input" defaultValue={deck?.company} maxLength={80} required />
            </div>
            <div className="field">
              <label htmlFor="dk-ind" style={{ fontSize: 14 }}>
                อุตสาหกรรม <span className="opt">(ใช้เป็นตัวกรอง)</span>
              </label>
              <input id="dk-ind" name="industry" className="input" defaultValue={deck?.industry ?? ''} maxLength={40} list="dk-industries" />
              <datalist id="dk-industries">
                {DECK_INDUSTRIES.map((i) => (
                  <option key={i} value={i} />
                ))}
              </datalist>
            </div>
            <div className="field">
              <label htmlFor="dk-stage" style={{ fontSize: 14 }}>
                รอบ / ระยะ <span className="opt">(ไม่บังคับ)</span>
              </label>
              <input id="dk-stage" name="stage" className="input" defaultValue={deck?.stage ?? ''} maxLength={40} placeholder="เช่น Seed, Series A" />
            </div>
            <div className="field">
              <label htmlFor="dk-raised" style={{ fontSize: 14 }}>
                ผลลัพธ์ <span className="opt">(ไม่บังคับ)</span>
              </label>
              <input id="dk-raised" name="raised" className="input" defaultValue={deck?.raised ?? ''} maxLength={60} placeholder="เช่น ระดมทุน $600K" />
            </div>
            <div className="field">
              <label htmlFor="dk-year" style={{ fontSize: 14 }}>
                ปี (ค.ศ.) <span className="opt">(ไม่บังคับ)</span>
              </label>
              <input id="dk-year" name="year" type="number" min={1990} max={2100} className="input" defaultValue={deck?.year ?? ''} />
            </div>
          </div>

          <div className="field">
            <label htmlFor="dk-sum" style={{ fontSize: 14 }}>
              สรุปสั้น <span className="opt">(แสดงบนการ์ด)</span>
            </label>
            <input id="dk-sum" name="summary" className="input" defaultValue={deck?.summary ?? ''} maxLength={300} placeholder="เด็คที่เล่าปัญหาและตลาดได้ชัดในไม่กี่หน้า" />
          </div>
          <div className="field">
            <label htmlFor="dk-les" style={{ fontSize: 14 }}>
              จุดเด่นที่ควรดู <span className="opt">(บรรทัดละข้อ)</span>
            </label>
            <textarea id="dk-les" name="lessons" className="textarea" rows={5} defaultValue={deck?.lessons ?? ''} maxLength={3000} placeholder={'เปิดด้วยปัญหาที่ทุกคนเคยเจอ\nตัวเลขตลาด TAM/SAM/SOM ชัดเจน\nปิดด้วย ask ที่เจาะจง'} />
          </div>
          <div className="grid-2" style={{ gap: 14 }}>
            <div className="field">
              <label htmlFor="dk-srcn" style={{ fontSize: 14 }}>
                ที่มา / เครดิต
              </label>
              <input id="dk-srcn" name="source_name" className="input" defaultValue={deck?.source_name ?? ''} maxLength={80} placeholder="เช่น เว็บไซต์ทางการของบริษัท" />
            </div>
            <div className="field">
              <label htmlFor="dk-srcu" style={{ fontSize: 14 }}>
                ลิงก์ที่มา
              </label>
              <input id="dk-srcu" name="source_url" type="url" className="input" defaultValue={deck?.source_url ?? ''} maxLength={500} placeholder="https://" />
            </div>
          </div>
          <p className="help muted" style={{ margin: 0, fontSize: 13 }}>
            เผยแพร่เฉพาะเด็คที่บริษัทเปิดเผยต่อสาธารณะแล้ว หรือได้รับอนุญาตจากเจ้าของ และใส่ที่มาทุกครั้ง
          </p>
          <label className="row" style={{ gap: 10, fontSize: 15, cursor: 'pointer' }}>
            <input type="checkbox" name="featured" defaultChecked={deck?.featured} /> ปักหมุด “แนะนำ” ไว้บนสุด
          </label>
        </section>
      </div>
    </form>
  )
}
