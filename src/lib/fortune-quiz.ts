// Founder Fortune — the short quiz that decides a person's founder type(s), and the draw that picks a
// partner to match. Pure functions shared by the page and /api/fortune/draw; nothing is stored.

import { FORTUNE_KEYS, fortuneOf, type FortuneDraw, type FortuneKey } from './fortune.ts'

export type Option = { text: string; type: FortuneKey }
/** `ask` may hold "|": the places where a long question may break into lines. */
export type Question = { ask: string; options: Option[] }

/**
 * Every type is offered in exactly four questions, so no type is easier to get than another, and any
 * two types meet in at most two of them, so somebody can be strong in both.
 */
export const QUIZ: Question[] = [
  {
    ask: 'ได้ไอเดียใหม่ตอนสามทุ่ม |คุณทำอะไรก่อน?',
    options: [
      { text: 'เปิดคอมลองทำตัวอย่างเลย', type: 'builder' },
      { text: 'หาว่าใครจะใช้ และมีคนทำไปแล้วหรือยัง', type: 'strategist' },
      { text: 'เล่าให้เพื่อนฟังจนเพื่อนอินตาม', type: 'pitcher' },
      { text: 'นึกออกทันทีว่าควรทักใครมาช่วย', type: 'connector' },
    ],
  },
  {
    ask: 'เข้าทีมกับคนที่ไม่เคยรู้จัก |คุณมักได้เป็นคนที่…',
    options: [
      { text: 'ช่วยได้ทุกจุดที่ยังไม่มีคนทำ', type: 'allrounder' },
      { text: 'ออกไปคุยกับผู้ใช้จริงตั้งแต่วันแรก', type: 'hustler' },
      { text: 'ชวนทีมคิดว่าอยากเปลี่ยนเรื่องอะไร', type: 'visionary' },
      { text: 'ทำให้งานของทีมดูดีและเข้าใจง่าย', type: 'creator' },
    ],
  },
  {
    ask: 'พรุ่งนี้ต้องส่ง |แต่งานยังไม่ถึงครึ่ง คุณจะ…',
    options: [
      { text: 'ตัดให้เหลือส่วนที่ใช้ได้จริง แล้วทำให้จบ', type: 'builder' },
      { text: 'ดูว่าอะไรได้คะแนนมากสุด แล้วทำอันนั้นก่อน', type: 'strategist' },
      { text: 'ดูว่าใครติดตรงไหน แล้วเข้าไปช่วย', type: 'allrounder' },
      { text: 'ลุยต่อ ทักทุกคนที่ช่วยได้จนกว่าจะเสร็จ', type: 'hustler' },
    ],
  },
  {
    ask: 'เพื่อนชมคุณ|เรื่องไหนบ่อยที่สุด?',
    options: [
      { text: 'พูดเรื่องยากให้ฟังง่าย', type: 'pitcher' },
      { text: 'รู้จักคนเยอะ เข้ากับคนได้เร็ว', type: 'connector' },
      { text: 'คิดไปไกลกว่าคนอื่น', type: 'visionary' },
      { text: 'ทำอะไรก็ออกมามีสไตล์', type: 'creator' },
    ],
  },
  {
    ask: 'ถ้าว่างหนึ่งเดือนเต็ม |คุณอยาก…',
    options: [
      { text: 'ทำแอปหรือของสักชิ้นที่อยากใช้เอง', type: 'builder' },
      { text: 'ลงแข่งหรือขึ้นเวทีสักงาน', type: 'pitcher' },
      { text: 'ลองเรียนหลายอย่างที่ยังไม่เคยทำ', type: 'allrounder' },
      { text: 'วางแผนสิ่งที่อยากเห็นในอีกห้าปี', type: 'visionary' },
    ],
  },
  {
    ask: 'ต้องหาผู้ใช้ 100 คนแรก |คุณเริ่มจาก…',
    options: [
      { text: 'เลือกก่อนว่ากลุ่มไหนต้องการที่สุด', type: 'strategist' },
      { text: 'ขอให้เพื่อนและรุ่นพี่ช่วยแนะนำต่อ', type: 'connector' },
      { text: 'ทักไปเองทีละคนจนครบ', type: 'hustler' },
      { text: 'ทำโพสต์หรือคลิปที่คนอยากแชร์', type: 'creator' },
    ],
  },
  {
    ask: 'ทีมเริ่มหมดไฟ |คุณช่วยแบบไหน?',
    options: [
      { text: 'ทำให้เสร็จสักชิ้น ทีมจะได้เห็นว่าไปต่อได้', type: 'builder' },
      { text: 'ชวนทุกคนไปกินข้าวแล้วคุยกัน', type: 'connector' },
      { text: 'หาคนที่อยากใช้ของเรามาให้ทีมเห็น', type: 'hustler' },
      { text: 'ชวนนึกว่าเราเริ่มเรื่องนี้เพราะอะไร', type: 'visionary' },
    ],
  },
  {
    ask: 'วันพรีเซนต์ |คุณอยากรับหน้าที่ไหน?',
    options: [
      { text: 'เตรียมตัวเลขและคำตอบให้กรรมการ', type: 'strategist' },
      { text: 'ยืนพูดหน้าห้อง', type: 'pitcher' },
      { text: 'คุมเวลา คุมสไลด์ แก้ปัญหาหน้างาน', type: 'allrounder' },
      { text: 'ออกแบบสไลด์และเดโมให้คนจำได้', type: 'creator' },
    ],
  },
]

/** The last question is about the partner, not the person: it steers the draw. */
export const WISH: { ask: string; options: { text: string; types: [FortuneKey, FortuneKey] }[] } = {
  ask: 'อยากได้คู่หูที่ช่วย|เรื่องไหนมากที่สุด?',
  options: [
    { text: 'ลงมือสร้างและออกแบบ', types: ['builder', 'creator'] },
    { text: 'พูด ขาย และหาลูกค้า', types: ['pitcher', 'hustler'] },
    { text: 'วางแผนและมองทิศทาง', types: ['strategist', 'visionary'] },
    { text: 'ดูแลทีมและพาไปรู้จักคน', types: ['connector', 'allrounder'] },
  ],
}

export const STEPS = QUIZ.length + 1
/** How often each type is offered, so "3 จาก 4" can be shown as it is. */
export const CHANCES = 4

/** One option index per question, the wish last. */
export type Answers = number[]

export function validAnswers(a: unknown): a is Answers {
  return Array.isArray(a) && a.length === STEPS && a.every((n) => Number.isInteger(n) && n >= 0 && n < 4)
}

export type Profile = { main: FortuneKey; second: FortuneKey | null; picks: Record<FortuneKey, number> }

/**
 * Most-picked type wins; a second type shows when it was picked at least twice. Answers spread over
 * (nearly) every type are what an All-Rounder looks like. Tied types are equally strong (both get
 * shown), so which one leads only has to be fair and the same every time for the same answers.
 */
export function profileOf(answers: Answers): Profile {
  const picks = Object.fromEntries(FORTUNE_KEYS.map((k) => [k, 0])) as Record<FortuneKey, number>
  const tie = { ...picks }
  const turn = answers.slice(0, QUIZ.length).reduce((n, a, i) => n + a * (i + 1), 0)
  QUIZ.forEach((q, i) => {
    const t = q.options[answers[i]].type
    picks[t]++
    tie[t] += 2 ** ((i * 3 + turn) % QUIZ.length)
  })
  const spread = FORTUNE_KEYS.filter((k) => picks[k] > 0).length
  const rank = [...FORTUNE_KEYS].sort((a, b) => picks[b] - picks[a] || tie[b] - tie[a])
  const main = spread >= 7 ? 'allrounder' : rank[0]
  const next = rank.find((k) => k !== main)!
  return { main, second: picks[next] >= 2 || main === 'allrounder' ? next : null, picks }
}

/** How strongly each possible partner is pulled towards this person. Their own types weigh nothing. */
export function partnerWeights(answers: Answers): Record<FortuneKey, number> {
  const p = profileOf(answers)
  const wish = WISH.options[answers[QUIZ.length]].types
  const w = Object.fromEntries(
    FORTUNE_KEYS.map((k) => {
      if (k === p.main || k === p.second) return [k, 0]
      let n = 0
      if (wish.includes(k)) n += 4
      if (fortuneOf(p.main)!.partner === k) n += 3
      if (p.second && fortuneOf(p.second)!.partner === k) n += 1.5
      // …and, below those, whatever this person showed least of.
      n += (CHANCES - p.picks[k]) / CHANCES
      return [k, n]
    }),
  ) as Record<FortuneKey, number>
  // Only the good matches stay in the cylinder (three, or more when more were asked for).
  const floor = Math.min(1.6, Object.values(w).sort((a, b) => b - a)[2])
  for (const k of FORTUNE_KEYS) if (w[k] < floor) w[k] = 0
  return w
}

/** Shake: `random` in [0, 1) picks one of the matching partners, better matches more often. */
export function drawPartner(answers: Answers, random: number): FortuneDraw {
  const { main, second } = profileOf(answers)
  const w = partnerWeights(answers)
  const pool = FORTUNE_KEYS.filter((k) => w[k] > 0)
  let left = random * pool.reduce((n, k) => n + w[k], 0)
  for (const k of pool) if ((left -= w[k]) < 0) return { main, second, partner: k }
  return { main, second, partner: pool[pool.length - 1] ?? FORTUNE_KEYS.find((k) => k !== main && k !== second)! }
}
