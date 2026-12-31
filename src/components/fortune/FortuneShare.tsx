'use client'
import { useEffect, useState } from 'react'
import { IconCheck, IconCopy, IconDownload, IconLine, IconShare } from '../icons'

function ping(m: string) {
  try {
    void fetch('/api/metrics', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ m }), keepalive: true })
  } catch {
    /* best-effort */
  }
}

/** Save / share the IG Story result card, send the link in LINE, copy the link. */
export default function FortuneShare({ fortuneKey, text, src, pageUrl }: { fortuneKey: string; text: string; src: string; pageUrl: string }) {
  const [file, setFile] = useState<File | null>(null)
  const [canShare, setCanShare] = useState(false)
  const [copied, setCopied] = useState(false)
  const [note, setNote] = useState<string | null>(null)

  useEffect(() => {
    const probe = new File([new Uint8Array(1)], 'x.png', { type: 'image/png' })
    if (!navigator.canShare?.({ files: [probe] })) return
    setCanShare(true)
    let cancelled = false
    fetch(src)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error())))
      .then((b) => !cancelled && setFile(new File([b], `founder-fortune-2027-${fortuneKey}.png`, { type: 'image/png' })))
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [src, fortuneKey])

  async function share() {
    if (!file) return
    setNote(null)
    try {
      await navigator.share({ files: [file], text: `${text} ลองของคุณที่ ${pageUrl.replace(/\/fortune\/.*/, '/fortune')} #StartSomething2027` })
      ping('share.native.fortune')
    } catch (err) {
      if ((err as Error).name !== 'AbortError') setNote('แชร์ไม่สำเร็จ — กด “บันทึก” แล้วโพสต์จาก Instagram แทนได้')
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(pageUrl)
      setCopied(true)
      ping('share.copy.fortune')
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setNote(pageUrl)
    }
  }

  return (
    <div className="ft-share">
      {canShare && (
        <button type="button" className="btn btn-orange btn-pill main" onClick={share} disabled={!file}>
          <IconShare size={18} /> {file ? 'แชร์ลง IG Story' : 'กำลังเตรียมการ์ด…'}
        </button>
      )}
      <a href={`${src}&download=1`} download className={canShare ? 'btn btn-pill' : 'btn btn-orange btn-pill main'}>
        <IconDownload size={18} /> {canShare ? 'บันทึก' : 'บันทึกการ์ด'}
      </a>
      <a href={`https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(pageUrl)}`} target="_blank" rel="noopener" className="btn btn-pill" onClick={() => ping('share.line.fortune')}>
        <IconLine size={18} /> LINE
      </a>
      <button type="button" className="btn btn-pill" onClick={copy}>
        {copied ? <IconCheck size={18} /> : <IconCopy size={18} />} {copied ? 'คัดลอกแล้ว' : 'คัดลอกลิงก์'}
      </button>
      {note && <p className="ft-note">{note}</p>}
    </div>
  )
}
