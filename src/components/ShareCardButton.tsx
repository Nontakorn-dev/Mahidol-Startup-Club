'use client'
import { useCallback, useEffect, useRef, useState, useTransition } from 'react'
import { saveGoal2027 } from '@/app/actions/campaign'
import { IconCheck, IconClose, IconCopy, IconDownload, IconImage, IconLine, IconShare } from './icons'

type Kind = 'profile' | 'team' | 'cofounder' | 'seeker'
type Format = 'story' | 'post'

const FORMATS: { key: Format; label: string; hint: string }[] = [
  { key: 'story', label: 'IG Story', hint: '9:16 · 1080×1920' },
  { key: 'post', label: 'โพสต์', hint: '4:5 · 1080×1350' },
]

const TITLES: Record<Kind, string> = {
  profile: 'การ์ดโปรไฟล์ของคุณ',
  team: 'การ์ดชวนคนเข้าทีม',
  cofounder: 'การ์ดหา Co-Founder',
  seeker: 'การ์ดกำลังหาทีม',
}

const GOAL_MAX = 80
const GOAL_IDEAS = ['ปั้นทีมลงแข่ง Hackathon ให้ได้ 1 รายการ', 'หา Co-Founder ที่ไปด้วยกันได้ยาว', 'เปลี่ยนไอเดียให้เป็น MVP ที่มีคนใช้จริง']

/** Anonymous campaign counter (allow-listed on the server). */
function ping(m: string) {
  try {
    void fetch('/api/metrics', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ m }), keepalive: true })
  } catch {
    /* best-effort */
  }
}

/**
 * "สร้างการ์ดแชร์": a ready-made image (IG Story or post size) of a profile / team / co-founder /
 * looking-for-a-team post, in the template of the season (2027 Limited Edition through January, then the club's classic look),
 * with share-to-app (phones), save, LINE link and copy link. Owners can add "My 2027 Goal".
 */
export default function ShareCardButton({
  kind,
  id,
  pageUrl,
  label = 'สร้างการ์ดแชร์',
  className = 'btn btn-outline btn-pill',
  y2027 = false,
  goal = null,
  canEditGoal = false,
  autoOpen = false,
  icon = 'image',
}: {
  kind: Kind
  id: string
  pageUrl: string
  label?: string
  className?: string
  /** Cards are in the 2027 Limited Edition template now (the server picks it by date). */
  y2027?: boolean
  /** Current "My 2027 Goal" of the card's owner. */
  goal?: string | null
  /** The viewer owns this card and may edit the goal (profile / their own seeker post). */
  canEditGoal?: boolean
  /** Just published (?card=1): open the card straight away, once. */
  autoOpen?: boolean
  icon?: 'image' | 'share'
}) {
  const [open, setOpen] = useState(false)
  const [format, setFormat] = useState<Format>('story')
  const [stamp, setStamp] = useState('')
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [canShareFiles, setCanShareFiles] = useState(false)
  const [copied, setCopied] = useState(false)
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)
  const [goalText, setGoalText] = useState(goal || '')
  const [goalSaved, setGoalSaved] = useState(goal || '')
  const [goalMsg, setGoalMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [saving, startSave] = useTransition()
  const [zoomed, setZoomed] = useState(false)

  const src = `/api/cards/${kind}/${id}?format=${format}&t=${stamp}`
  const fileName = `mahidol-startup-${kind}${y2027 ? '-2027' : ''}-${format}.png`

  useEffect(() => {
    if (!open) return
    const probe = new File([new Uint8Array(1)], 'x.png', { type: 'image/png' })
    setCanShareFiles(Boolean(navigator.canShare?.({ files: [probe] })))
    // Esc closes the full-screen view first, then the dialog.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setZoomed((z) => {
        if (!z) setOpen(false)
        return false
      })
    }
    document.addEventListener('keydown', onKey)
    // The page behind must not scroll while the sheet is open (phones).
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open])

  // The share sheet must open right on the tap, so fetch the image as soon as it's previewed.
  useEffect(() => {
    if (!open || !canShareFiles) return
    let cancelled = false
    setFile(null)
    fetch(src)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error())))
      .then((b) => !cancelled && setFile(new File([b], fileName, { type: 'image/png' })))
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [open, canShareFiles, src, fileName])

  const openDialog = useCallback(() => {
    setStamp(Date.now().toString(36)) // fresh image with the latest profile / post
    setLoaded(false)
    setFailed(false)
    setNote(null)
    setZoomed(false)
    setOpen(true)
  }, [])

  const opened = useRef(false)
  useEffect(() => {
    if (!autoOpen || opened.current) return
    opened.current = true
    openDialog()
    // Refreshing or sharing this address must not open the card again.
    const u = new URL(window.location.href)
    u.searchParams.delete('card')
    window.history.replaceState(window.history.state, '', u)
  }, [autoOpen, openDialog])

  function reload() {
    setLoaded(false)
    setFailed(false)
    setStamp(Date.now().toString(36))
  }

  function pick(f: Format) {
    if (f === format) return
    setLoaded(false)
    setFailed(false)
    setFormat(f)
  }

  function saveGoal() {
    setGoalMsg(null)
    startSave(async () => {
      const r = await saveGoal2027(goalText)
      if (!r.ok) return setGoalMsg({ ok: false, text: r.error })
      setGoalSaved(r.goal || '')
      setGoalText(r.goal || '')
      setGoalMsg({ ok: true, text: r.goal ? 'บันทึกเป้าหมายแล้ว — การ์ดอัปเดตแล้ว' : 'ลบเป้าหมายแล้ว' })
      reload()
    })
  }

  async function shareImage() {
    if (!file) return
    setNote(null)
    // The link goes to the clipboard for the Story's "Link" sticker. Not awaited: the share sheet has
    // to open within the tap. Only the image is shared — with text attached, Instagram may not be offered.
    const link = navigator.clipboard?.writeText(pageUrl).then(
      () => true,
      () => false,
    )
    try {
      await navigator.share({ files: [file] })
      ping(`share.native.${kind}`)
      if (await link) setNote({ ok: true, text: format === 'story' ? 'คัดลอกลิงก์ให้แล้ว — ใน Story กดสติกเกอร์ “ลิงก์” แล้ววางได้เลย' : 'คัดลอกลิงก์ให้แล้ว — วางในแคปชันหรือคอมเมนต์ได้เลย' })
    } catch (err) {
      if ((err as Error).name !== 'AbortError') setNote({ ok: false, text: 'แชร์ไม่สำเร็จ — กด “บันทึกรูป” แล้วโพสต์จากแอปแทนได้' })
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(pageUrl)
      setCopied(true)
      ping(`share.copy.${kind}`)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setNote({ ok: true, text: pageUrl })
    }
  }

  const steps: [string, string][] =
    format === 'story'
      ? [
          canShareFiles ? ['กด “แชร์ลง IG Story”', 'เลือก Instagram แล้วเลือก Story'] : ['บันทึกรูป', 'เปิด Instagram เลือก Story แล้วใส่รูปนี้'],
          ['ติดสติกเกอร์ “ลิงก์”', canShareFiles ? 'คัดลอกลิงก์ไว้ให้แล้ว แค่กดวาง' : 'กด “คัดลอกลิงก์” ด้านล่าง แล้วนำไปวาง'],
          ['จัดตำแหน่งให้สวย', 'วางตรงที่ว่าง ไม่บังข้อความและ QR'],
        ]
      : [
          canShareFiles ? ['กด “แชร์รูปไป IG / LINE”', 'เลือกแอปที่อยากโพสต์'] : ['บันทึกรูป', 'นำไปโพสต์ใน Instagram หรือ Facebook'],
          ['ใส่ลิงก์ในแคปชัน', canShareFiles ? 'คัดลอกลิงก์ไว้ให้แล้ว แค่กดวาง' : 'กด “คัดลอกลิงก์” ด้านล่าง แล้วนำไปวาง'],
        ]
  const lineShare = `https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(pageUrl)}`
  const goalDirty = goalText.trim() !== goalSaved.trim()

  return (
    <>
      <button type="button" className={className} onClick={openDialog}>
        {icon === 'share' ? <IconShare size={18} /> : <IconImage size={18} />} {label}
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

            {/* Desktop: preview left, settings + actions right. Phones: a big preview on top (tap for
                full screen), settings scroll below it, and the save / share buttons stay at the bottom. */}
            <div className="scm-body">
              <div className="scm-stage">
                <div className={`scm-frame ${format}`}>
                  {!loaded && !failed && (
                    <span className="scm-skel" role="status">
                      <span className="sk-logo" />
                      <span className="sk-avatar" />
                      <span className="sk-line w80" />
                      <span className="sk-line w60" />
                      <span className="sk-line w70 thin" />
                      <span className="sk-qr" />
                      <span className="sk-label">กำลังสร้างการ์ด…</span>
                    </span>
                  )}
                  {failed && (
                    <span className="scm-loading">
                      สร้างการ์ดไม่สำเร็จ
                      <button type="button" className="btn btn-outline btn-sm" onClick={reload}>
                        ลองใหม่
                      </button>
                    </span>
                  )}
                  {/* eslint-disable-next-line @next/next/no-img-element -- generated PNG */}
                  <img key={src} src={src} alt={TITLES[kind]} onLoad={() => setLoaded(true)} onError={() => setFailed(true)} className={loaded ? 'on' : ''} />
                  {loaded && (
                    <button type="button" className="scm-zoom-btn" onClick={() => setZoomed(true)} aria-label="ขยายดูการ์ดเต็มจอ">
                      <span className="scm-zoom-hint">แตะเพื่อขยาย</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="scm-settings">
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

                {y2027 && canEditGoal && (
                  <div className="scm-goal">
                    <label htmlFor="goal-2027">
                      <strong>My 2027 Goal</strong> <span className="muted">— เป้าหมายปีนี้ของคุณ (แสดงบนการ์ด 2027 และโปรไฟล์สาธารณะ)</span>
                    </label>
                    <div className="row" style={{ gap: 8 }}>
                      <input
                        id="goal-2027"
                        className="input"
                        value={goalText}
                        maxLength={GOAL_MAX}
                        placeholder={GOAL_IDEAS[0]}
                        onChange={(e) => setGoalText(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && goalDirty && saveGoal()}
                      />
                      <button type="button" className="btn btn-primary btn-sm" onClick={saveGoal} disabled={saving || !goalDirty}>
                        {saving ? 'กำลังบันทึก…' : 'บันทึก'}
                      </button>
                    </div>
                    <div className="row wrap" style={{ gap: 6 }}>
                      {!goalText &&
                        GOAL_IDEAS.map((g) => (
                          <button key={g} type="button" className="chip-btn" onClick={() => setGoalText(g)}>
                            {g}
                          </button>
                        ))}
                      <span className="muted" style={{ fontSize: 12, marginLeft: 'auto' }}>
                        {[...goalText].length}/{GOAL_MAX}
                      </span>
                    </div>
                    {goalMsg && <p className={`scm-note ${goalMsg.ok ? '' : 'error'}`}>{goalMsg.text}</p>}
                  </div>
                )}

                <div className="scm-tips">
                  <h3>{format === 'story' ? 'วิธีแชร์ลง Story' : 'วิธีแชร์ลงโพสต์'}</h3>
                  <ol className="scm-steps">
                    {steps.map(([title, detail], i) => (
                      <li key={title}>
                        <span className="n">{i + 1}</span>
                        <span className="t">
                          <b>{title}</b>
                          <span>{detail}</span>
                        </span>
                      </li>
                    ))}
                  </ol>
                  <div className="scm-tags">
                    <span>ติดแท็กให้เพื่อนตามมา</span>
                    {y2027 && <b>#StartSomething2027</b>}
                    <b>#MahidolStartupClub</b>
                  </div>
                  {kind === 'profile' && canEditGoal && (
                    <p>
                      อยากให้การ์ดเด่นขึ้น เพิ่มรูป ทักษะ และผลงานที่ <a href="/me">โปรไฟล์ของฉัน</a> การ์ดจะอัปเดตตามทันที
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="scm-actions">
              {canShareFiles ? (
                <button type="button" className="btn btn-primary scm-main" onClick={shareImage} disabled={!file}>
                  <IconShare size={18} /> {file ? (format === 'story' ? 'แชร์ลง IG Story' : 'แชร์รูปไป IG / LINE') : 'กำลังเตรียมรูป…'}
                </button>
              ) : (
                <a href={`${src}&download=1`} download={fileName} className="btn btn-primary scm-main">
                  <IconDownload size={18} /> บันทึกรูป
                </a>
              )}
              <div className="scm-more">
                {canShareFiles && (
                  <a href={`${src}&download=1`} download={fileName} className="btn btn-outline">
                    <IconDownload size={18} /> บันทึกรูป
                  </a>
                )}
                <a href={lineShare} target="_blank" rel="noopener" className="btn btn-outline" onClick={() => ping(`share.line.${kind}`)}>
                  <IconLine size={18} /> ส่งใน LINE
                </a>
                <button type="button" className="btn btn-outline" onClick={copyLink}>
                  {copied ? <IconCheck size={18} /> : <IconCopy size={18} />} {copied ? 'คัดลอกแล้ว' : 'คัดลอกลิงก์'}
                </button>
              </div>
              {note && (
                <p className={`scm-note ${note.ok ? 'ok' : 'error'}`} role="status">
                  {note.text}
                </p>
              )}
            </div>
          </div>

          {zoomed && (
            <div className="scm-zoom" role="dialog" aria-modal="true" aria-label="การ์ดเต็มจอ" onClick={() => setZoomed(false)}>
              {/* eslint-disable-next-line @next/next/no-img-element -- generated PNG, same as the preview */}
              <img src={src} alt={TITLES[kind]} />
              <button type="button" className="sq-btn scm-zoom-close" aria-label="ปิดภาพเต็มจอ" onClick={() => setZoomed(false)}>
                <IconClose />
              </button>
            </div>
          )}
        </div>
      )}
    </>
  )
}
