// Unit tests for the release rules and the Founder Fortune data.
// Run: npm run test:unit   (node --test with built-in TypeScript type stripping, Node ≥ 22.18)
import { test } from 'node:test'
import { wrapFortune } from '../../src/lib/cards/fortune-wrap.ts'
import assert from 'node:assert/strict'
import {
  releaseState, visibleTo, gatedFeature, openTo, switchPatch, ADMIN_SEES_EARLY, bangkokLocalToIso, isoToBangkokLocal,
  EARLIEST_LAUNCH, beforeEarliest, effectiveLaunch, releaseNow,
  cachedReleases, releasesFor, forgetCachedReleases, releaseStore, RELEASE_TTL_MS,
  type FeatureKey, type ReleaseRow,
} from '../../src/lib/release-logic.ts'
import { addDays, currentWeek, mondayOf, parseSpan, parseWeek, upcomingMonday, weekOf, weeklyIssue, countFrom, todayBangkok } from '../../src/lib/weeks.ts'
import { FORTUNES, fortuneOf, parseDraw, thaiNumber, partnerHref, fortuneArt } from '../../src/lib/fortune.ts'
import { CHANCES, QUIZ, WISH, drawPartner, partnerWeights, profileOf, validAnswers } from '../../src/lib/fortune-quiz.ts'

const ALL: FeatureKey[] = ['campaign', 'cards', 'fortune', 'decks', 'weekly', 'redesign']
const LAUNCH = '2027-01-05T00:00:00+07:00'
const before = Date.parse('2027-01-04T23:59:59+07:00')
const after = Date.parse('2027-01-05T00:00:00+07:00')
const row = (o: Partial<ReleaseRow> = {}): ReleaseRow => ({ key: 'decks', launch_at: LAUNCH, approved: false, killed: false, ...o })

const F = 'decks'

test('defaults are hidden: no row, unapproved, no launch time, bad time', () => {
  assert.equal(releaseState(F, undefined, false, after), 'hidden')
  assert.equal(releaseState(F, null, false, after), 'hidden')
  assert.equal(releaseState(F, row(), false, after), 'hidden') // seeded rows are approved=false
  assert.equal(releaseState(F, row({ approved: true, launch_at: null }), false, after), 'hidden')
  assert.equal(releaseState(F, row({ approved: true, launch_at: 'not a date' }), false, after), 'hidden')
})

test('approved: scheduled before the Bangkok launch moment, live from it', () => {
  assert.equal(releaseState(F, row({ approved: true }), false, before), 'scheduled')
  assert.equal(releaseState(F, row({ approved: true }), false, after), 'live')
})

test('kill switch beats approval and the env override', () => {
  assert.equal(releaseState(F, row({ approved: true, killed: true }), false, after), 'killed')
  assert.equal(releaseState(F, row({ killed: true }), true, after), 'killed')
  assert.equal(releaseState(F, row({ killed: true }), true, before), 'killed')
})

test('LAUNCHED_FEATURES env forces live only from the earliest launch moment, unless killed', () => {
  assert.equal(releaseState(F, undefined, true, before), 'scheduled')
  assert.equal(releaseState(F, row(), true, before), 'scheduled')
  assert.equal(releaseState(F, undefined, true, after), 'live')
  // a feature without a campaign date (redesign) is not held back
  assert.equal(releaseState('redesign', undefined, true, Date.parse('2026-12-16T12:00:00+07:00')), 'live')
})

test('nothing opens a calendar feature before its day — not an earlier approved time, not the env', () => {
  // 1 Jan 2027, 09:00: Pitch Deck approved for 31 Dec (set before the floor existed / by DB edit)
  const jan1 = Date.parse('2027-01-01T09:00:00+07:00')
  const early = row({ approved: true, launch_at: '2026-12-31T00:00:00+07:00' })
  assert.equal(releaseState(F, early, false, jan1), 'scheduled')
  assert.equal(releaseState(F, early, true, jan1), 'scheduled')
  assert.equal(releaseState(F, early, false, after), 'live')
  assert.equal(effectiveLaunch(F, early.launch_at), after)
  // every chapter, one millisecond before / at its day
  const days: Record<string, string> = { campaign: '2027-01-01', cards: '2026-12-29', decks: '2027-01-05', weekly: '2027-01-11' }
  for (const [k, d] of Object.entries(days)) {
    const at = Date.parse(`${d}T00:00:00+07:00`)
    assert.equal(EARLIEST_LAUNCH[k as FeatureKey], `${d}T00:00:00+07:00`)
    const approvedNow = { key: k, launch_at: '2026-12-16T00:00:00+07:00', approved: true, killed: false }
    assert.equal(releaseState(k, approvedNow, true, at - 1), 'scheduled', `${k} before`)
    assert.equal(releaseState(k, approvedNow, false, at), 'live', `${k} at`)
    assert.equal(beforeEarliest(k, at - 1), true)
    assert.equal(beforeEarliest(k, at), false)
  }
  assert.equal(beforeEarliest('redesign', 0), false)
  // a later launch time than the floor is kept
  assert.equal(releaseState('decks', { key: 'decks', launch_at: '2027-01-06T08:00:00+07:00', approved: true, killed: false }, false, Date.parse('2027-01-05T12:00:00+07:00')), 'scheduled')
})

test('test clock (MSC_TEST_NOW) only works against a local Supabase', () => {
  const t = '2027-01-02T00:00:00+07:00'
  assert.equal(releaseNow({ MSC_TEST_NOW: t, NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321' }), Date.parse(t))
  assert.equal(releaseNow({ MSC_TEST_NOW: t, NEXT_PUBLIC_SUPABASE_URL: 'http://localhost:54321' }), Date.parse(t))
  for (const url of ['https://abcdefgh.supabase.co', 'https://127.0.0.1.evil.example', '', 'not a url']) {
    const n = releaseNow({ MSC_TEST_NOW: t, NEXT_PUBLIC_SUPABASE_URL: url })
    assert.ok(Math.abs(n - Date.now()) < 5_000, `real clock for ${url || '(empty)'}`)
  }
  assert.ok(Math.abs(releaseNow({ MSC_TEST_NOW: 'garbage', NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321' }) - Date.now()) < 5_000)
})

test('who sees what: guest / user / admin, with and without preview', () => {
  for (const s of ['hidden', 'scheduled', 'killed'] as const) {
    assert.equal(visibleTo(s, 'guest', true), false, `guest ${s}`)
    assert.equal(visibleTo(s, 'user', true), false, `user ${s}`)
    assert.equal(visibleTo(s, 'admin', true), true, `admin preview ${s}`)
    assert.equal(visibleTo(s, 'admin', false), false, `admin no-preview ${s}`)
  }
  for (const r of ['guest', 'user', 'admin'] as const) assert.equal(visibleTo('live', r, false), true)
})

test('shared pages: admins see what users see, plus fortune in its place', () => {
  assert.deepEqual([...ADMIN_SEES_EARLY], ['fortune'])
})

test('fortune follows the switch even for an existing approval with a future date', () => {
  const now = Date.parse('2026-12-31T19:00:00+07:00')
  const legacy = row({ key: 'fortune', launch_at: '2027-01-02T00:00:00+07:00', approved: true })
  assert.equal(beforeEarliest('fortune', now), false)
  assert.equal(effectiveLaunch('fortune', legacy.launch_at), null)
  assert.equal(releaseState('fortune', legacy, false, now), 'live')
  assert.equal(releaseState('fortune', { ...legacy, launch_at: null }, false, now), 'live')
  assert.equal(releaseState('fortune', null, true, now), 'hidden')
  assert.equal(releaseState('fortune', { ...legacy, approved: false }, true, after), 'hidden')
  const off = { ...legacy, ...switchPatch('fortune', false, legacy.launch_at, now) }
  const on = { ...off, ...switchPatch('fortune', true, off.launch_at, now) }
  assert.equal(on.launch_at, new Date(now).toISOString())
  for (const when of [now, after]) {
    const hidden = releaseState('fortune', off, true, when)
    const live = releaseState('fortune', on, false, when)
    assert.equal(hidden, 'killed')
    assert.equal(live, 'live')
    for (const role of ['guest', 'user', 'admin'] as const) {
      assert.equal(visibleTo(live, role, true), true)
      assert.equal(openTo(live, role), true)
      assert.equal(visibleTo(hidden, role, true), role === 'admin')
      assert.equal(openTo(hidden, role), role === 'admin')
    }
  }
})

test('fortune bypasses the calendar memo for both transitions and fails closed', async () => {
  forgetCachedReleases()
  const on = row({ key: 'fortune', approved: true })
  const off = { ...on, approved: false, killed: true }
  await cachedReleases(async () => [on])
  assert.deepEqual(await releasesFor('fortune', async () => [off]), [off])
  assert.equal(await releasesFor('fortune', async () => null), null)
  assert.equal(await releasesFor('fortune', async () => { throw Error('offline') }), null)
  forgetCachedReleases()
  await cachedReleases(async () => [off])
  assert.deepEqual(await releasesFor('fortune', async () => [on]), [on])
  forgetCachedReleases()
})

test('the admin switch: on opens now or on the day set, never before the first day; off always hides', () => {
  const now = Date.parse('2026-12-29T19:00:00+07:00')
  const row = (key: string, p: ReturnType<typeof switchPatch>, launch_at: string | null) => ({ key, launch_at, ...p })
  // before its day: waits, then opens by itself
  const early = row('decks', switchPatch('decks', true, null, now), null)
  assert.equal(releaseState('decks', early, false, now), 'scheduled')
  assert.equal(releaseState('decks', early, false, after), 'live')
  // a later day that was set is kept; a past one (or none) means now
  const later = '2027-02-01T00:00:00.000Z'
  assert.equal(switchPatch('cards', true, later, now).launch_at, later)
  assert.equal(switchPatch('cards', true, '2026-01-01T00:00:00Z', now).launch_at, new Date(now).toISOString())
  assert.equal(releaseState('cards', row('cards', switchPatch('cards', true, null, now), null), false, now), 'live')
  // off: hidden even when the env override says open, and it can be switched on again
  const off = row('cards', switchPatch('cards', false, null, now), '2026-12-28T00:00:00Z')
  assert.equal(releaseState('cards', off, true, now), 'killed')
  assert.equal(releaseState('cards', { ...off, ...switchPatch('cards', true, off.launch_at, now) }, false, now), 'live')
})

test('Bangkok datetime-local ⇄ ISO', () => {
  assert.equal(bangkokLocalToIso('2027-01-01T00:00'), '2026-12-31T17:00:00.000Z')
  assert.equal(bangkokLocalToIso('2027-01-11T09:30'), '2027-01-11T02:30:00.000Z')
  assert.equal(bangkokLocalToIso('2027-02-30T00:00'), null)
  assert.equal(bangkokLocalToIso('2027-13-01T00:00'), null)
  assert.equal(bangkokLocalToIso('garbage'), null)
  assert.equal(isoToBangkokLocal('2026-12-31T17:00:00.000Z'), '2027-01-01T00:00')
  assert.equal(isoToBangkokLocal('2027-01-02T00:00:00+07:00'), '2027-01-02T00:00')
  assert.equal(isoToBangkokLocal(null), '')
  for (const l of ['2027-01-01T00:00', '2027-01-05T23:59', '2026-12-16T12:00']) {
    assert.equal(isoToBangkokLocal(bangkokLocalToIso(l)), l)
  }
})

test('own pages of a hidden feature: admins only', () => {
  for (const s of ['hidden', 'scheduled', 'killed'] as const) {
    assert.equal(openTo(s, 'guest'), false)
    assert.equal(openTo(s, 'user'), false)
    assert.equal(openTo(s, 'admin'), true)
  }
  assert.equal(openTo('live', 'guest'), true)
})

test('fortune quiz: every type is offered equally, and every draw is a real match', () => {
  const offered = QUIZ.flatMap((q) => q.options.map((o) => o.type))
  for (const f of FORTUNES) assert.equal(offered.filter((t) => t === f.key).length, CHANCES, f.key)
  for (const q of QUIZ) assert.equal(new Set(q.options.map((o) => o.type)).size, 4)
  assert.equal(new Set(WISH.options.flatMap((o) => o.types)).size, 8)
  const mains: Record<string, number> = {}
  for (let n = 0; n < 4 ** 8; n += 7) {
    const a = [...Array.from({ length: 8 }, (_, i) => (n >> (2 * i)) & 3), n % 4]
    const p = profileOf(a)
    mains[p.main] = (mains[p.main] ?? 0) + 1
    assert.notEqual(p.main, p.second)
    const w = partnerWeights(a)
    assert.ok(Object.values(w).filter((x) => x > 0).length >= 3)
    for (const r of [0, 0.37, 0.8, 0.999999]) {
      const d = drawPartner(a, r)
      assert.ok(d.partner !== p.main && d.partner !== p.second && w[d.partner] > 0)
      assert.deepEqual(parseDraw(d.main, d.second, d.partner), d)
    }
  }
  const counts = Object.values(mains)
  assert.equal(counts.length, 8)
  assert.ok(Math.max(...counts) < 2.5 * Math.min(...counts), JSON.stringify(mains))
  // somebody who always answers as a builder is one, and the partner they asked for is the likeliest
  const builder = QUIZ.map((q) => Math.max(0, q.options.findIndex((o) => o.type === 'builder')))
  assert.equal(profileOf([...builder, 1]).main, 'builder')
  const w = partnerWeights([...builder, 1])
  assert.equal(w.pitcher, Math.max(...Object.values(w)))
  assert.equal(validAnswers([0, 1, 2, 3, 0, 1, 2, 3, 0]), true)
  for (const bad of [null, [], [0, 1, 2, 3, 0, 1, 2, 3], [0, 1, 2, 3, 0, 1, 2, 3, 4], [0, 1, 2, 3, 0, 1, 2, 3, '0']]) assert.equal(validAnswers(bad), false)
})

test('fortune descriptions are complete on the card and contain only public copy', () => {
  for (const f of FORTUNES) {
    assert.ok(f.tagline.trim().length > 0, f.key)
    assert.doesNotMatch(f.tagline, /approve|รออนุมัติ|[|…]/i)
  }
  assert.deepEqual(Object.fromEntries(FORTUNES.map((f) => [f.key, f.tagline])), {
    builder: 'คุณเป็นผู้สร้าง ที่สามารถรังสรรค์สิ่งที่ใกล้ตัวที่สุดเป็นผลงานในทีม',
    pitcher: 'คุณมีวาทศิลป์ที่สามารถถ่ายทอดไอเดียต่างๆให้ผู้ฟังคล้อยตามอยากร่วมทีมด้วย',
    creator: 'คุณคิดค้นสิ่งใหม่ๆมาเป็นผลงานได้เสมอ แม้มันจะดูเป็นไปได้ยากก็ตาม',
    strategist: 'คุณเป็นนักวางแผนตัวยง แม้แผนการยุ่งเหยินแค่ไหนคุณเอาอยู่',
    connector: 'คุณเป็นคนที่เข้าสังคมได้ง่าย เปรียบเสมือนสะพานที่เชื่อมโยงถึงทุกคนในทีม',
    visionary: 'คุณมีสัญชาตญาณที่แม่นยำ สามารถมองปัญหาต่างๆได้ทะลุปรุโปร่ง แม้ปัญหาจะยากก็ตาม',
    hustler: 'เป้าหมายมีไว้พุ่งชน ฉันทำได้ทุกอย่างที่ทีมต้องการ',
    allrounder: 'ทีมขาดตรงไหน ฉันมักจะอุดรอยรั่วได้ทันที',
  })
})

test('fortune copy fills the row before wrapping, including across spaces', () => {
  const s = fortuneOf('strategist')!.tagline
  const first = 'คุณเป็นนักวางแผนตัวยง แม้แผนการ'
  const measure = (text: string) => text.length
  assert.equal(wrapFortune(s, first.length, measure)[0], first)
  assert.deepEqual(wrapFortune(s, s.length, measure), [s])
  assert.deepEqual(wrapFortune('สิ่งใหม่ ๆ', 'สิ่งใหม่'.length, measure), ['สิ่ง', 'ใหม่ ๆ'])
})

test('fortune address: bad values fall back to a sensible pair', () => {
  assert.deepEqual(parseDraw('creator'), { main: 'creator', second: null, partner: 'strategist' })
  assert.deepEqual(parseDraw('creator', 'creator', 'creator'), { main: 'creator', second: null, partner: 'strategist' })
  assert.equal(parseDraw('nope'), null)
  for (const f of FORTUNES) for (const s of [null, ...FORTUNES.map((x) => x.key)]) {
    const d = parseDraw(f.key, s, 'zzz')!
    assert.ok(d.partner !== d.main && d.partner !== d.second, `${f.key}+${s}`)
  }
})

test('fortune: 8 types, unique sticks, partners pair up both ways, emblems are SVG', () => {
  assert.equal(FORTUNES.length, 8)
  assert.deepEqual(
    FORTUNES.map((f) => f.name).sort(),
    ['All-Rounder', 'Builder', 'Connector', 'Creator', 'Hustler', 'Pitcher', 'Strategist', 'Visionary'].sort(),
  )
  assert.equal(new Set(FORTUNES.map((f) => f.stick)).size, 8)
  for (const f of FORTUNES) {
    const p = fortuneOf(f.partner)
    assert.ok(p, `${f.key} partner exists`)
    assert.equal(p.partner, f.key, `${f.key} ↔ ${p.key}`)
    assert.equal(Object.hasOwn(f, 'prophecy'), false)
    assert.match(f.color, /^#[0-9A-F]{6}$/)
    assert.equal(f.strengths.length, 3)
    assert.equal(f.watchOut.length, 2)
    assert.ok(partnerHref(f.key).startsWith('/teams'))
    const svg = fortuneArt(f.key, 120)
    assert.match(svg, /^<svg[^>]+width="120"/)
    assert.ok(svg.endsWith('</svg>'))
  }
  assert.equal(fortuneOf('nope'), null)
  assert.equal(thaiNumber(27), '๒๗')
})

test('proxy gate: only the pages that belong to a feature', () => {
  assert.equal(gatedFeature('/fortune'), 'fortune')
  assert.equal(gatedFeature('/fortune/builder'), 'fortune')
  assert.equal(gatedFeature('/start-something'), 'campaign')
  assert.equal(gatedFeature('/weekly'), 'weekly')
  assert.equal(gatedFeature('/decks'), 'decks')
  assert.equal(gatedFeature('/decks/front-series-c-2020/download'), 'decks')
  for (const p of ['/', '/teams', '/opportunities', '/me', '/fortunes', '/decksx', '/admin/weekly', '/api/fortune/draw']) assert.equal(gatedFeature(p), null, p)
})

test('weekly weeks: Monday–Sunday in Bangkok, issue numbers, the coming post', () => {
  assert.equal(mondayOf('2027-01-11'), '2027-01-11') // Monday
  assert.equal(mondayOf('2027-01-17'), '2027-01-11') // Sunday
  assert.equal(mondayOf('2027-01-09'), '2027-01-04') // Saturday
  assert.equal(upcomingMonday('2027-01-09'), '2027-01-11') // Sat → coming Monday
  assert.equal(upcomingMonday('2027-01-10'), '2027-01-11') // Sun
  assert.equal(upcomingMonday('2027-01-11'), '2027-01-11') // Mon → today
  assert.equal(upcomingMonday('2027-01-12'), '2027-01-18') // Tue → next
  assert.equal(weeklyIssue('2027-01-04'), null)
  assert.equal(weeklyIssue('2027-01-11'), 1)
  assert.equal(weeklyIssue('2027-01-18'), 2)
  assert.equal(weeklyIssue('2027-03-01'), 8)

  // The reviewer's case: made on Saturday 9 Jan for the post on Monday 11 Jan → 11–17 Jan, not 9–15.
  const w = weekOf(parseWeek(undefined, '2027-01-09'))
  assert.equal(w.monday, '2027-01-11')
  assert.equal(w.last, '2027-01-17')
  assert.equal(w.label, '11–17 ม.ค. 2570')
  assert.equal(w.issue, 1)
  assert.equal(w.start, Date.parse('2027-01-11T00:00:00+07:00'))
  assert.equal(w.end, Date.parse('2027-01-18T00:00:00+07:00')) // exclusive: Sunday 23:59:59 is in, Monday 00:00 is out
  assert.equal(countFrom(w, '2027-01-09'), '2027-01-11') // badges count from the post day
  assert.equal(countFrom(w, '2027-01-13'), '2027-01-13') // …or from today once the week has begun

  assert.equal(weekOf('2027-01-11', 2).label, '11–24 ม.ค. 2570')
  assert.equal(weekOf('2026-12-28').label, '28 ธ.ค. 2569 – 3 ม.ค. 2570')
  assert.equal(weekOf('2027-01-25').label, '25–31 ม.ค. 2570')
  assert.equal(weekOf('2027-02-22').label, '22–28 ก.พ. 2570')
  assert.equal(weekOf('2027-03-29').label, '29 มี.ค. – 4 เม.ย. 2570')

  assert.equal(parseWeek('2027-01-14', '2027-01-09'), '2027-01-11') // any day snaps to its Monday
  assert.equal(parseWeek('2027-02-30', '2027-01-09'), '2027-01-11') // invalid → coming post
  assert.equal(parseWeek('x', '2027-01-12'), '2027-01-18')
  assert.equal(parseSpan('2'), 2)
  assert.equal(parseSpan('7'), 1)
  assert.equal(addDays('2026-12-31', 1), '2027-01-01')

  // the public page's week = the week we are in
  assert.equal(currentWeek('2027-01-13').monday, '2027-01-11')
  assert.equal(todayBangkok(Date.parse('2027-01-10T17:00:00Z')), '2027-01-11') // 00:00 Monday in Bangkok
  assert.equal(todayBangkok(Date.parse('2027-01-10T16:59:59Z')), '2027-01-10')
})

test('release memo: one per process, cleared by admin changes, never stale, fails closed', async () => {
  let t = 1_000_000
  const clock = () => t
  let reads = 0
  let answer: ReleaseRow[] | null = [row({ approved: true })]
  let gate: (() => void) | null = null
  const read = async () => {
    reads++
    const seen = answer // what the table held when this read started
    if (gate) await new Promise<void>((r) => { const g = gate!; gate = () => { g(); r() } })
    return seen
  }
  forgetCachedReleases()
  // the store lives on globalThis, so every copy of the module shares it
  assert.equal(releaseStore(), (globalThis as any)[Symbol.for('msc.feature-releases')])
  // callers at the same moment share one read; within the TTL no new read
  const [a, b] = await Promise.all([cachedReleases(read, clock), cachedReleases(read, clock)])
  assert.equal(reads, 1); assert.equal(a, b)
  t += RELEASE_TTL_MS - 1; await cachedReleases(read, clock); assert.equal(reads, 1)
  // past the TTL: the caller waits for a fresh read (no stale-while-revalidate)
  t += 1; answer = [row({ approved: true, killed: true })]
  assert.equal((await cachedReleases(read, clock))![0].killed, true); assert.equal(reads, 2)
  // an admin change clears it at once
  answer = [row({ approved: true, killed: false })]
  forgetCachedReleases()
  assert.equal((await cachedReleases(read, clock))![0].killed, false); assert.equal(reads, 3)
  // a read that began before the change must not refill the memo after it
  gate = () => {}
  answer = [row({ approved: true, killed: false })]
  t += RELEASE_TTL_MS
  const slow = cachedReleases(read, clock)
  forgetCachedReleases()
  answer = [row({ approved: true, killed: true })]
  const opened = gate as () => void; gate = null
  const fresh = await cachedReleases(read, clock) // starts its own read, does not join the old one
  assert.equal(fresh![0].killed, true)
  assert.equal((await (opened(), slow))![0].killed, false, 'the old read itself saw the old rows')
  assert.equal((await cachedReleases(read, clock))![0].killed, true, 'old read did not overwrite')
  // read errors: last good rows for up to a minute, no retry storm, then fail closed
  t += RELEASE_TTL_MS; answer = null; const before = reads
  assert.equal((await cachedReleases(read, clock))![0].killed, true)
  await cachedReleases(read, clock); assert.equal(reads, before + 1, 'no retry within the TTL after a failure')
  t += 60_000
  assert.equal(await cachedReleases(read, clock), null)
  // after an admin change during an outage there is no last-good copy: hidden
  forgetCachedReleases()
  assert.equal(await cachedReleases(read, clock), null)
  forgetCachedReleases()
})
