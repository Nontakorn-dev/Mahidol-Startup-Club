'use client'
import { useEffect, useState } from 'react'
import { IconCheck, IconCopy, IconDownload, IconShare } from '../icons'

/** Download-all, share to IG (phones), and the ready-made caption for the weekly carousel. */
export default function WeeklyActions({ days, total, caption, stamp }: { days: number; total: number; caption: string; stamp: string }) {
  const [copied, setCopied] = useState(false)
  const [files, setFiles] = useState<File[] | null>(null)
  const [canShare, setCanShare] = useState(false)
  const [shareError, setShareError] = useState<string | null>(null)

  // Phones can hand all slides to Instagram in one go via the share sheet. The share must start
  // right on the tap, so the images are fetched ahead of time.
  useEffect(() => {
    const probe = typeof File !== 'undefined' ? new File([new Uint8Array(1)], 'x.png', { type: 'image/png' }) : null
    if (!probe || !navigator.canShare?.({ files: [probe] })) return
    setCanShare(true)
    let cancelled = false
    Promise.all(
      Array.from({ length: total }, (_, n) =>
        fetch(`/api/admin/weekly/slide?days=${days}&n=${n}&t=${stamp}`)
          .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
          .then((b) => new File([b], `${String(n + 1).padStart(2, '0')}.png`, { type: 'image/png' })),
      ),
    )
      .then((f) => !cancelled && setFiles(f))
      .catch(() => !cancelled && setShareError('โหลดรูปไม่ครบ ลองรีเฟรชหน้า'))
    return () => {
      cancelled = true
    }
  }, [days, total, stamp])

  async function share() {
    if (!files) return
    setShareError(null)
    try {
      await navigator.share({ files, text: caption })
    } catch (err) {
      if ((err as Error).name !== 'AbortError') setShareError('แชร์ไม่สำเร็จ — ใช้ “ดาวน์โหลดทั้งหมด” แทนได้')
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(caption)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <section className="panel" style={{ gap: 16 }}>
      <div className="row wrap" style={{ gap: 10 }}>
        <a href={`/api/admin/weekly/zip?days=${days}`} className="btn btn-primary" download>
          <IconDownload size={18} /> ดาวน์โหลดทั้งหมด ({total} รูป, .zip)
        </a>
        {canShare && (
          <button type="button" className="btn btn-outline-brand" onClick={share} disabled={!files}>
            <IconShare size={18} /> {files ? 'แชร์ไป Instagram / LINE' : 'กำลังเตรียมรูป…'}
          </button>
        )}
      </div>
      {shareError && <span style={{ color: 'var(--danger)', fontSize: 13 }}>{shareError}</span>}
      <div className="stack" style={{ gap: 8 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2>แคปชันพร้อมโพสต์</h2>
          <button type="button" className="btn btn-outline btn-sm" onClick={copy}>
            {copied ? <IconCheck size={16} /> : <IconCopy size={16} />} {copied ? 'คัดลอกแล้ว' : 'คัดลอก'}
          </button>
        </div>
        <textarea readOnly value={caption} rows={8} className="weekly-caption" onFocus={(e) => e.currentTarget.select()} />
      </div>
    </section>
  )
}
