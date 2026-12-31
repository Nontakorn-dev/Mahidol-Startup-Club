'use client'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { drawQuery, fortuneArt, fortuneOf, numeralLift, thaiNumber, type FortuneDraw } from '@/lib/fortune'
import { CHANCES, QUIZ, STEPS, WISH, drawPartner, profileOf, type Answers } from '@/lib/fortune-quiz'
import { markFortunePlayed } from '@/lib/fortune-visit'
import FortuneCup, { loadCup } from './FortuneCup'
import FortuneView from './FortuneView'

/**
 * Founder Fortune, in the order of the campaign clip:
 *   intro → quiz (nine taps) → profile (who you are) → shake → stick (it flies at you) → number → result
 * The quiz decides the person's own type(s); the cylinder draws the partner that suits them.
 */
type Phase = 'intro' | 'quiz' | 'profile' | 'shake' | 'stick' | 'number' | 'result' | 'closed'

const SHAKE_MS = 2300
const NUMBER_MS = 2500
const STICK_WORDS: Record<number, string> = { 1: 'หนึ่ง', 3: 'สาม', 7: 'เจ็ด', 9: 'เก้า', 12: 'สิบสอง', 18: 'สิบแปด', 21: 'ยี่สิบเอ็ด', 27: 'ยี่สิบเจ็ด' }
/** Numerals drifting around the cylinder: x %, y %, size, blur, delay. */
const BUBBLES: [string, number, number, number, number, number][] = [
  ['๗', 10, 26, 46, 0, 0], ['๑๒', 84, 20, 64, 2, 0.3], ['๓', 90, 48, 44, 0, 0.7], ['๒๑', 4, 56, 74, 3, 0.5], ['๙', 22, 74, 40, 0, 0.9],
  ['๑', 78, 72, 54, 1, 0.15], ['๑๘', 14, 6, 70, 3, 0.75], ['๒๗', 92, 5, 48, 0, 0.45], ['๙', 96, 86, 80, 3, 1], ['๓', 34, 14, 36, 1, 0.6],
]

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))
const still = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export default function FortuneGame({ siteUrl, loggedIn }: { siteUrl: string; loggedIn: boolean }) {
  const [phase, setPhase] = useState<Phase>('intro')
  const [answers, setAnswers] = useState<Answers>([])
  const [step, setStep] = useState(0)
  const [draw, setDraw] = useState<FortuneDraw | null>(null)
  const stage = useRef<HTMLDivElement>(null)
  const stick = useRef<HTMLDivElement>(null)
  const result = useRef<HTMLDivElement>(null)
  const alive = useRef(true)
  const locked = useRef(false)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  // Bring the stage back under the header when a new scene starts (the quiz or the result may have scrolled).
  const entered = useRef(false)
  useLayoutEffect(() => {
    if (phase !== 'intro') entered.current = true
    if (entered.current && ['intro', 'quiz', 'profile', 'shake', 'closed'].includes(phase)) stage.current?.scrollIntoView({ behavior: 'auto', block: 'start' })
  }, [phase])

  const begin = () => {
    void loadCup().catch(() => undefined)
    setAnswers([])
    setStep(0)
    setDraw(null)
    setPhase('quiz')
  }

  // Invited by the pop-up ("เริ่มเล่น"): straight to the first question.
  useEffect(() => {
    if (window.location.hash !== '#play') return
    window.history.replaceState(window.history.state, '', window.location.pathname)
    begin()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const answer = async (choice: number) => {
    if (locked.current) return
    locked.current = true
    const next = [...answers.slice(0, step), choice]
    setAnswers(next)
    await pause(still() ? 0 : 260) // long enough to see the tap land
    locked.current = false
    if (!alive.current) return
    if (step + 1 < STEPS) setStep(step + 1)
    else setPhase('profile')
  }

  const back = () => {
    if (locked.current) return
    if (step === 0) setPhase('intro')
    else setStep(step - 1)
  }

  const shake = useCallback(async () => {
    if (locked.current) return
    locked.current = true
    setDraw(null)
    setPhase('shake')
    let got: FortuneDraw | null = null
    try {
      const [res] = await Promise.all([
        fetch('/api/fortune/draw', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ answers }) }),
        pause(still() ? 300 : SHAKE_MS),
      ])
      if (res.status === 404) {
        locked.current = false
        setPhase('closed')
        return
      }
      const j = (await res.json()) as Partial<FortuneDraw>
      if (res.ok && j.main && j.partner && fortuneOf(j.main) && fortuneOf(j.partner)) got = { main: j.main, second: j.second ?? null, partner: j.partner }
    } catch {
      /* offline: draw here, by the same rules */
    }
    got ??= drawPartner(answers, Math.random())
    new Image().src = `/api/fortune/card/${got.main}?format=story&${drawQuery(got)}`
    if (!alive.current) return
    navigator.vibrate?.(30)
    setDraw(got) // the cylinder now lets a stick out and calls fly()
    if (still()) {
      setPhase('number')
      await pause(900)
      locked.current = false
      if (alive.current) setPhase('result')
    }
  }, [answers])

  /** The stick leaves the cylinder and comes at the viewer until its writing fills the stage. */
  const fly = useCallback(async () => {
    const s = stage.current?.getBoundingClientRect()
    const c = stage.current?.querySelector('.ft-cup')?.getBoundingClientRect()
    const el = stick.current
    setPhase('stick')
    if (s && c && el?.animate) {
      const w = el.offsetWidth
      const small = ((38 / 404) * c.width) / w
      const x0 = c.left - s.left + (297 / 404) * c.width
      const y0 = c.top - s.top + (8 / 886) * c.height
      const at = (x: number, y: number, r: number, k: number) => `translate(${x - w / 2}px, ${y}px) rotate(${r}deg) scale(${k})`
      const rise = el.offsetHeight * small * 0.8
      const words = el.firstElementChild as HTMLElement
      const centre = words.offsetTop + words.offsetHeight / 2 // of the writing, from the stick's tip
      el.style.zIndex = '1' // still among the others
      el.style.opacity = '1'
      try {
        const up = at(x0 + rise * 0.15, y0 - rise, 8.5, small)
        await el.animate([{ transform: at(x0, y0, 8.5, small) }, { transform: up }], { duration: 420, easing: 'cubic-bezier(.3,.1,.5,1)', fill: 'forwards' }).finished
        el.style.zIndex = '4' // out: now in front of everything
        const mid = at(s.width * 0.56, -rise * 0.5, 5, small * 2.2)
        const near = at(s.width / 2, s.height / 2 - centre, 0, 1)
        await el.animate([{ transform: up }, { transform: mid, offset: 0.42 }, { transform: near }], { duration: 820, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' }).finished
        await pause(850)
        const over = at(s.width / 2, s.height / 2 - centre * 2.6, 0, 2.6)
        await el.animate([{ transform: near }, { transform: over }], { duration: 260, easing: 'ease-in', fill: 'forwards' }).finished
      } catch {
        /* the page was left, or the animation was cancelled */
      }
    }
    if (!alive.current) return
    setPhase('number')
    await pause(NUMBER_MS)
    locked.current = false
    if (alive.current) setPhase('result')
  }, [])

  // Shaking the phone shakes the cylinder (Android & browsers that allow motion without a prompt).
  useEffect(() => {
    if (phase !== 'profile') return
    const DM = window.DeviceMotionEvent as (typeof DeviceMotionEvent & { requestPermission?: () => Promise<string> }) | undefined
    if (!DM || typeof DM.requestPermission === 'function') return
    const onMotion = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity
      if (a && Math.abs(a.x ?? 0) + Math.abs(a.y ?? 0) + Math.abs(a.z ?? 0) > 38) void shake()
    }
    window.addEventListener('devicemotion', onMotion)
    return () => window.removeEventListener('devicemotion', onMotion)
  }, [phase, shake])

  useEffect(() => {
    if (phase !== 'result') return
    markFortunePlayed() // no more invitations
    result.current?.scrollIntoView({ behavior: 'auto', block: 'start' })
  }, [phase])

  const partner = draw && fortuneOf(draw.partner)!

  if (phase === 'result' && draw)
    return (
      <div ref={result} className="ft-result-wrap">
        <FortuneView draw={draw} picks={profileOf(answers).picks} siteUrl={siteUrl} loggedIn={loggedIn} onShake={shake} onRestart={begin} />
      </div>
    )

  const busy = phase === 'shake' || phase === 'stick'
  return (
    <div
      ref={stage}
      className={`ft-stage is-${phase}`}
      style={partner ? ({ '--ft-color': partner.color, '--ft-ink': partner.ink } as CSSProperties) : undefined}
    >
      {phase === 'intro' && (
        <div className="ft-scene ft-intro">
          <div className="ft-copy">
            <h1>
              เซียมซีหาคู่หู <span>2027</span>
            </h1>
            <p>
              <span>ตอบ {STEPS} ข้อ รู้ว่าเป็น Founder สายไหน</span> <span>แล้วเขย่าหาคู่หูที่เข้ากับคุณ</span>
            </p>
          </div>
          <div className="ft-cup-box sway">
            <FortuneCup mode="still" />
          </div>
          <div className="ft-act">
            <button type="button" className="ft-cta" onClick={begin}>
              เริ่มตอบคำถาม
            </button>
            <span>เล่นฟรี ไม่ต้องล็อกอิน</span>
          </div>
        </div>
      )}

      {phase === 'quiz' && <Quiz step={step} answers={answers} onAnswer={answer} onBack={back} />}

      {phase === 'profile' && <ProfileScene answers={answers} onShake={shake} onBack={begin} />}

      {busy && (
        <div className="ft-scene ft-shaking">
          <h2 aria-live="polite">{phase === 'shake' ? 'ตั้งจิตนึกถึงคู่หู' : ''}</h2>
          <i className="ft-ring" />
          <i className="ft-ring late" />
          {BUBBLES.map(([n, x, y, size, blur, delay], i) => (
            <b key={i} className="ft-bubble" aria-hidden="true" style={{ left: `${x}%`, top: `${y}%`, fontSize: size * 0.5, width: size, height: size, filter: blur ? `blur(${blur}px)` : undefined, animationDelay: `${-delay * 2}s` }}>
              {n}
            </b>
          ))}
          <div className="ft-cup-box big">
            <FortuneCup mode={phase === 'stick' ? 'gone' : draw && !still() ? 'rise' : 'shake'} onRisen={fly} />
          </div>
          {partner && (
            <div ref={stick} className="ft-stick" aria-hidden="true">
              <div>
                <b>{thaiNumber(partner.stick)}</b>
                <span>{partner.th.replace('สาย', '')}</span>
              </div>
            </div>
          )}
        </div>
      )}

      {phase === 'number' && partner && (
        <div className="ft-scene ft-number">
          <i className="ft-ring" />
          <h2>ได้ใบที่{STICK_WORDS[partner.stick]}!</h2>
          <div className="ft-3d" aria-hidden="true" style={{ transform: `translateY(${-numeralLift(partner.stick)}em)` }}>
            <div>
              {Array.from({ length: 16 }, (_, i) => (
                <b key={i} style={{ transform: `translateZ(${i * -3}px)` }} className={i ? 'side' : ''}>
                  {thaiNumber(partner.stick)}
                </b>
              ))}
            </div>
          </div>
          <p aria-live="polite">
            คู่หูของคุณคือ
            <strong>{partner.name}</strong>
            {partner.th}
          </p>
        </div>
      )}

      {phase === 'closed' && (
        <div className="ft-scene ft-intro">
          <div className="ft-copy">
            <h2>เซียมซียังไม่เปิดให้เล่น</h2>
            <p>ลองกลับมาใหม่ภายหลัง</p>
          </div>
        </div>
      )}
    </div>
  )
}

function Quiz({ step, answers, onAnswer, onBack }: { step: number; answers: Answers; onAnswer: (i: number) => void; onBack: () => void }) {
  const wish = step === QUIZ.length
  const q = wish ? WISH : QUIZ[step]
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus({ preventScroll: true }), [step])
  return (
    <div className="ft-scene ft-quiz">
      <div className="ft-bar">
        <button type="button" onClick={onBack}>
          ย้อนกลับ
        </button>
        <span>
          {step + 1} / {STEPS}
        </span>
        <i role="progressbar" aria-label="ทำไปแล้ว" aria-valuemin={0} aria-valuemax={STEPS} aria-valuenow={step}>
          <u style={{ width: `${((step + (answers.length > step ? 1 : 0)) / STEPS) * 100}%` }} />
        </i>
      </div>
      <div className="ft-paper" key={step}>
        <h2 ref={heading} tabIndex={-1}>
          <span>
            {q.ask.split('|').map((part) => (
              <span key={part}>{part}</span>
            ))}
          </span>
        </h2>
        <div className="ft-options">
          {q.options.map((o, i) => (
            <button key={o.text} type="button" aria-pressed={answers[step] === i} onClick={() => onAnswer(i)}>
              {o.text}
            </button>
          ))}
        </div>
      </div>
      <p className="ft-hint">{wish ? 'ข้อสุดท้าย ใช้เลือกคู่หูให้คุณ' : 'เลือกข้อที่ใกล้ตัวที่สุด ไม่มีถูกผิด'}</p>
    </div>
  )
}

function ProfileScene({ answers, onShake, onBack }: { answers: Answers; onShake: () => void; onBack: () => void }) {
  const p = profileOf(answers)
  const main = fortuneOf(p.main)!
  const second = p.second ? fortuneOf(p.second)! : null
  return (
    <div className="ft-scene ft-profile">
      <div className="ft-paper">
        <p className="k">{second ? 'คุณเด่นสองสาย' : 'คุณคือ'}</p>
        <div className="ft-types">
          {[main, ...(second ? [second] : [])].map((f) => (
            <div key={f.key}>
              <span dangerouslySetInnerHTML={{ __html: fortuneArt(f.key, 96, 0) }} />
              <strong>{f.name}</strong>
              <small>
                {f.th} {p.picks[f.key] > 0 && `${p.picks[f.key]}/${CHANCES}`}
              </small>
            </div>
          ))}
        </div>
        <p className="t">{second && <strong>{main.name} · </strong>}{main.tagline}</p>
        {second && <p className="t"><strong>{second.name} · </strong>{second.tagline}</p>}
      </div>
      <div className="ft-act">
        <button type="button" className="ft-cta" onClick={onShake}>
          เขย่าหาคู่หู
        </button>
        <button type="button" className="ft-text-btn" onClick={onBack}>
          ตอบใหม่
        </button>
      </div>
      <div className="ft-cup-box peek">
        <FortuneCup mode="still" />
      </div>
    </div>
  )
}
