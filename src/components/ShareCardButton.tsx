'use client'
import { useCallback, useEffect, useState } from 'react'
import { IconCheck, IconClose, IconCopy, IconDownload, IconImage, IconLine, IconShare } from './icons'

type Kind = 'profile' | 'team' | 'cofounder'
type Format = 'story' | 'post'

const FORMATS: { key: Format; label: string; hint: string }[] = [
  { key: 'story', label: 'IG Story', hint: '9:16 · 1080×1920' },
  { key: 'post', label: 'โพสต์', hint: '4:5 · 1080×1350' },
]

const TITLES: Record<Kind, string> = {
  profile: 'การ์ดโปรไฟล์ของคุณ',
  team: 'การ์ดชวนคนเข้าทีม',
  cofounder: 'การ์ดหา Co-Founder',
}

/**
 * "สร้างการ์ดแชร์": a ready-made image (IG Story or post size) of a profile / team / co-founder post,
 * with share-to-app (phones), save, LINE link and copy link.
 */
export default function ShareCardButton({
  kind,
  id,
  pageUrl,
  label = 'สร้างการ์ดแชร์',
  className = 'btn btn-outline btn-pill',
}: {
  kind: Kind
  id: string
  pageUrl: string
  label?: string
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const [format, setFormat] = useState<Format>('story')
  const [stamp, setStamp] = useState('')
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [canShareFiles, setCanShareFiles] = useState(false)
  const [copied, setCopied] = useState(false)
  const [note, setNote] = useState<string | null>(null)

  const src = `/api/cards/${kind}/${id}?format=${format}&t=${stamp}`

  useEffect(() => {
    if (!open) return
    const probe = new File([new Uint8Array(1)], 'x.png', { type: 'image/png' })
    setCanShareFiles(Boolean(navigator.canShare?.({ files: [probe] })))
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  // The share sheet must open right on the tap, so fetch the image as soon as it's previewed.
  useEffect(() => {
    if (!open || !canShareFiles) return
    let cancelled = false
    setFile(null)
    fetch(src)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error())))
      .then((b) => !cancelled && setFile(new File([b], `mahidol-startup-${kind}-${format}.png`, { type: 'image/png' })))
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [open, canShareFiles, src, kind, format])

  const openDialog = useCallback(() => {
    setStamp(Date.now().toString(36)) // fresh image with the latest profile / post
    setLoaded(false)
    setFailed(false)
    setNote(null)
    setOpen(true)
  }, [])

  function pick(f: Format) {
    if (f === format) return
    setLoaded(false)
    setFailed(false)
    setFormat(f)
  }

  async function shareImage() {
    if (!file) return
    setNote(null)
    try {
      await navigator.share({ files: [file], text: pageUrl })
    } catch (err) {
      if ((err as Error).name !== 'AbortError') setNote('แชร์ไม่สำเร็จ — กด “บันทึกรูป” แล้วโพสต์จากแอปแทนได้')
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(pageUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setNote(pageUrl)
    }
  }

  const lineShare = `https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(pageUrl)}`

  return (
    <>
      <button type="button" className={className} onClick={openDialog}>
        <IconImage size={18} /> {label}
      </button>
      {open && (
        <div className="modal-backdrop share-card-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="share-card-modal" role="dialog" aria-modal="true" aria-labelledby="share-card-title">
            <div className="scm-head">
              <h2 id="share-card-title">{TITLES[kind]}</h2>
              <button type="button" className="sq-btn" aria-label="ปิด" onClick={() => setOpen(false)}>
                <IconClose />
              </button>
            </div>

            {/* The whole image always fits: it scales to the stage, never cropped or scrolled. */}
            <div className="scm-stage">
              <div className={`scm-frame ${format}`}>
                {!loaded && !failed && (
                  <span className="scm-loading">
                    <span className="scm-spinner" aria-hidden="true" />
                    กำลังสร้างการ์ด…
                  </span>
                )}
                {failed && <span className="scm-loading">สร้างการ์ดไม่สำเร็จ ลองใหม่อีกครั้ง</span>}
                {/* eslint-disable-next-line @next/next/no-img-element -- generated PNG */}
                <img key={src} src={src} alt={TITLES[kind]} onLoad={() => setLoaded(true)} onError={() => setFailed(true)} className={loaded ? 'on' : ''} />
              </div>
            </div>

            <div className="scm-side">
              <div role="tablist" aria-label="ขนาดรูป" className="segmented share-card-sizes">
                {FORMATS.map((f) => (
                  <button key={f.key} type="button" role="tab" aria-selected={format === f.key} onClick={() => pick(f.key)}>
                    <span style={{ fontWeight: 600 }}>{f.label}</span>
                    <span className="muted" style={{ fontSize: 12, fontWeight: 400 }}>
                      {f.hint}
                    </span>
                  </button>
                ))}
              </div>

              <div className="share-card-actions">
                {canShareFiles && (
                  <button type="button" className="btn btn-primary" onClick={shareImage} disabled={!file}>
                    <IconShare size={18} /> {file ? 'แชร์รูปไป IG / LINE' : 'กำลังเตรียมรูป…'}
                  </button>
                )}
                <a href={`${src}&download=1`} download className={canShareFiles ? 'btn btn-outline' : 'btn btn-primary'}>
                  <IconDownload size={18} /> บันทึกรูป
                </a>
                <a href={lineShare} target="_blank" rel="noopener" className="btn btn-outline">
                  <IconLine size={18} /> ส่งลิงก์ใน LINE
                </a>
                <button type="button" className="btn btn-outline" onClick={copyLink}>
                  {copied ? <IconCheck size={18} /> : <IconCopy size={18} />} {copied ? 'คัดลอกแล้ว' : 'คัดลอกลิงก์'}
                </button>
              </div>
              {note && <p className="scm-note error">{note}</p>}
              <div className="scm-tips">
                <p>
                  {format === 'story'
                    ? 'ลง IG Story: กดบันทึกรูป แล้วเปิด Instagram → Story → เลือกรูปนี้ → เพิ่มสติกเกอร์ “Link” แล้ววางลิงก์ที่คัดลอกไว้'
                    : 'ลงโพสต์ IG / Facebook: บันทึกรูปแล้วโพสต์ได้เลย · QR บนการ์ดพาคนสแกนมาที่หน้านี้'}
                </p>
                {kind === 'profile' && (
                  <p>
                    อยากให้การ์ดเด่นขึ้น? เพิ่มรูป ทักษะ และ “ผลงาน &amp; ประสบการณ์” ที่ <a href="/me">โปรไฟล์ของฉัน</a> — การ์ดอัปเดตตามทันที
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
