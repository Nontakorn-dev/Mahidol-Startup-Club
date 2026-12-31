// Launch days, end to end. Restarts `next start` on each launch moment of START SOMETHING. 2027 with
// the test clock (MSC_TEST_NOW — honoured only against a local Supabase) and checks, for a guest, a
// member and an admin viewing as the public, that exactly the chapters that are out can be seen —
// pages, APIs, menus, the campaign banner and hub copy, the hub's meta description, the sitemap — and
// that nothing names or links a later chapter. Also: an approval dated before the lock and the
// LAUNCHED_FEATURES env cannot open calendar features early; the 2027 card template ends on 1 Feb.
//
// LOCAL ONLY — it rewrites feature_releases and starts/stops the server itself. Needs a production
// build made with the local env (`npm run build`), seeded test users and their cookies:
//
//   STATE_DIR=<dir with state-admin.json, state-user.json, ids.json> PORT=3100 \
//   NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_SECRET_KEY=… (+ the rest of the local env) \
//   node scripts/test/launch-days.mjs
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'

const PORT = Number(process.env.PORT || 3100)
const BASE = `http://localhost:${PORT}`
const SB = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(SB)) throw new Error('refusing: Supabase is not the local stack')
const DIR = process.env.STATE_DIR
const ids = JSON.parse(readFileSync(`${DIR}/ids.json`, 'utf8'))
const cookieOf = (k) => JSON.parse(readFileSync(`${DIR}/state-${k}.json`, 'utf8')).cookies.map((c) => `${c.name}=${c.value}`).join('; ')
const ROLES = { guest: '', user: cookieOf('user') }
const db = createClient(SB, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

// Fortune retains a legacy date in the fixture to verify the switch ignores it.
const DAY = { campaign: '2027-01-01', cards: '2026-12-29', fortune: '2027-01-02', decks: '2027-01-05', weekly: '2027-01-11' }
const FEATURES = Object.keys(DAY)

// Anything that names, links or dates a chapter. None of it may reach someone who can't see it yet.
const NEEDLES = {
  campaign: ['START SOMETHING', 'cmp-banner', 'href="/start-something"', 'StartSomething2027'],
  cards: ['/api/cards/', 'สร้างการ์ด', 'New Year, New Team', 'MY 2027 GOAL', 'My 2027 Goal', 'แชร์ประกาศนี้'],
  // Dates as whole numbers only (“5 ม.ค.” must not match an event closing on “25 ม.ค.”).
  fortune: ['เซียมซี', 'Founder Fortune', 'href="/fortune', '/api/fortune', 'รู้จักสายของตัวเอง', /(?<![0-9])2 ม\.ค\./],
  decks: ['Pitch Deck', 'Behind the Pitch', 'href="/decks', 'เรียนรู้จากเด็คจริง', 'คลังเด็ค', /(?<![0-9])5 ม\.ค\./],
  weekly: ['MSC Weekly', 'MSC WEEKLY', 'Weekly Opportunities', 'href="/weekly"', 'ไม่พลาดงานแข่ง', 'งานแข่งทุกวันจันทร์', /(?<![0-9])11 ม\.ค\./],
}
const PAGES = [
  { f: 'campaign', path: '/start-something', marker: 'cmp-hero' },
  { f: 'fortune', path: '/fortune', marker: 'ft-stage' },
  { f: 'fortune', path: '/fortune/builder', marker: 'ft-result' },
  { f: 'decks', path: '/decks', marker: 'deck-card' },
  { f: 'weekly', path: '/weekly', marker: 'weekly-head' },
]
const SURFACES = ['/', '/teams', '/opportunities', `/teams/looking/${ids.seeker}`, `/teams/${ids.team}`, `/u/${ids.user}`, '/sitemap.xml']

let pass = 0
const failures = []
function check(name, ok, detail = '') {
  if (ok) pass++
  else failures.push(`${name}${detail ? ` — ${detail}` : ''}`)
}

async function get(path, role, init = {}) {
  const res = await fetch(BASE + path, { redirect: 'manual', ...init, headers: { ...(init.headers || {}), ...(ROLES[role] ? { cookie: ROLES[role] } : {}) } })
  const type = res.headers.get('content-type') || ''
  const body = type.includes('text') || type.includes('json') || type.includes('xml') ? await res.text() : ''
  return { status: res.status, body, headers: res.headers }
}

let server = null
async function startServer(env) {
  // Its own process group, so stopping it also stops the next-server child.
  server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(PORT)], {
    env: { ...process.env, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: true,
  })
  let log = ''
  server.stdout.on('data', (d) => (log += d))
  server.stderr.on('data', (d) => (log += d))
  for (let i = 0; i < 100; i++) {
    await wait(300)
    if (server.exitCode !== null || server.signalCode) throw new Error('server exited:\n' + log)
    try {
      const r = await fetch(BASE + '/robots.txt')
      if (r.ok) return
    } catch {
      /* not up yet */
    }
  }
  throw new Error('server did not start:\n' + log)
}
async function stopServer() {
  if (!server) return
  const s = server
  server = null
  if (s.exitCode === null && !s.signalCode) {
    const gone = new Promise((r) => s.once('exit', r))
    try {
      process.kill(-s.pid, 'SIGTERM')
    } catch {
      s.kill('SIGTERM')
    }
    await gone
  }
  // Wait until the port is free again.
  for (let i = 0; i < 50; i++) {
    try {
      await fetch(BASE + '/robots.txt')
      await wait(200)
    } catch {
      return
    }
  }
  throw new Error(`port ${PORT} still in use`)
}

async function setRows(launchAt, killed = []) {
  for (const key of FEATURES) {
    const at = launchAt === 'default' ? `${DAY[key]}T00:00:00+07:00` : launchAt
    const { error } = await db.from('feature_releases').update({ approved: true, killed: killed.includes(key), launch_at: at }).eq('key', key)
    if (error) throw error
  }
}

const NOT_FOUND = 'ไม่พบหน้านี้'
// Meta description of the hub (what link previews show).
const metaDesc = (html) => (/<meta name="description" content="([^"]*)"/.exec(html) || [])[1] || ''

async function scenario({ name, now, env = '', rows = 'default', killed = [], live }) {
  await setRows(rows, killed)
  await startServer({ ...(now ? { MSC_TEST_NOW: now } : {}), LAUNCHED_FEATURES: env })
  const tag = `[${name}]`
  try {
    for (const role of Object.keys(ROLES)) {
      const t = `${tag} ${role}`
      for (const p of PAGES) {
        const r = await get(p.path, role)
        if (live.includes(p.f)) check(`${t} ${p.path} open`, r.status === 200 && r.body.includes(p.marker), `status ${r.status}`)
        else if (role === 'guest') check(`${t} ${p.path} real 404`, r.status === 404 && !r.body.includes(p.marker), `status ${r.status}`)
        else check(`${t} ${p.path} not found`, (r.status === 404 || r.body.includes(`<title>${NOT_FOUND}`)) && !r.body.includes(p.marker), `status ${r.status}`)
      }
      const pages = [...SURFACES, ...(live.includes('campaign') ? ['/start-something'] : []), ...(role === 'user' ? ['/me'] : [])]
      for (const path of pages) {
        const r = await get(path, role)
        check(`${t} ${path} loads`, r.status === 200, `status ${r.status}`)
        for (const f of FEATURES) {
          if (live.includes(f)) continue
          for (const needle of NEEDLES[f]) check(`${t} ${path} does not name ${f} (“${needle}”)`, typeof needle === 'string' ? !r.body.includes(needle) : !needle.test(r.body))
        }
      }
      // APIs follow the same release rules.
      const draw = await get('/api/fortune/draw', role, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ answers: [0, 0, 0, 0, 0, 0, 0, 0, 0] }) })
      check(`${t} fortune draw API`, live.includes('fortune') ? draw.status === 200 : draw.status === 404, `status ${draw.status}`)
      const fc = await get('/api/fortune/card/builder?format=og', role)
      check(`${t} fortune card API`, live.includes('fortune') ? fc.status === 200 : fc.status === 404, `status ${fc.status}`)
      const card = await get(`/api/cards/seeker/${ids.seeker}?format=story`, role)
      check(`${t} seeker card API`, live.includes('cards') ? card.status === 200 : card.status === 404, `status ${card.status}`)
    }
    // What the public does see, says only that.
    if (live.includes('campaign')) {
      const hub = await get('/start-something', 'guest')
      const desc = metaDesc(hub.body)
      check(`${tag} hub meta description present`, desc.startsWith('แคมเปญเดือนมกราคม 2027'), desc)
      const meta = { cards: 'สร้างการ์ดหาทีม 2027', fortune: 'เขย่าเซียมซีสตาร์ตอัป', decks: 'เปิดคลัง Pitch Deck', weekly: 'สรุปงานแข่งทุกวันจันทร์' }
      for (const [f, phrase] of Object.entries(meta)) check(`${tag} hub description ${live.includes(f) ? 'names' : 'omits'} ${f}`, live.includes(f) === desc.includes(phrase), desc)
      const home = await get('/', 'guest')
      const pitch = { cards: 'หาทีม', fortune: 'รู้จักสายของตัวเอง', decks: 'เรียนรู้จากเด็คจริง', weekly: 'ไม่พลาดงานแข่ง' }
      const line = (/ปีนี้อย่าเริ่มคนเดียว[^<]*/.exec(home.body) || [''])[0]
      for (const [f, phrase] of Object.entries(pitch)) check(`${tag} banner ${live.includes(f) ? 'names' : 'omits'} ${f}`, live.includes(f) === line.includes(phrase), line)
    }
    const sm = await get('/sitemap.xml', 'guest')
    for (const [path, f] of [['/start-something', 'campaign'], ['/fortune', 'fortune'], ['/decks', 'decks'], ['/weekly', 'weekly']]) {
      check(`${tag} sitemap ${live.includes(f) ? 'has' : 'omits'} ${path}`, live.includes(f) === sm.body.includes(`${path}</loc>`))
    }
    // The 2027 Limited Edition template: used for every card through January, classic from 1 Feb (the date decides, `theme` is ignored).
    if (live.includes('cards')) {
      const me = await get('/me', 'user')
      const feb = Date.parse(now || new Date().toISOString()) >= Date.parse('2027-02-01T00:00:00+07:00')
      check(`${tag} /me ${feb ? 'no longer offers' : 'offers'} the 2027 card`, feb !== me.body.includes('สร้างการ์ด 2027'))
      const y = await get(`/api/cards/team/${ids.team}?format=story&theme=${feb ? 'y2027' : 'classic'}&download=1`, 'user')
      const name = y.headers.get('content-disposition') || ''
      check(`${tag} card uses the ${feb ? 'classic' : '2027'} template`, name.includes('-2027-') === !feb, name)
    }
  } finally {
    await stopServer()
  }
}

const SCENARIOS = [
  { name: '31 Dec 23:59 — everything approved', now: '2026-12-31T23:59:30+07:00', live: ['cards', 'fortune'] },
  { name: '1 Jan 00:00 — New Year, New Team', now: '2027-01-01T00:00:30+07:00', live: ['campaign', 'cards', 'fortune'] },
  { name: '2 Jan 00:00 — legacy date cannot reopen Fortune', now: '2027-01-02T00:00:30+07:00', killed: ['fortune'], live: ['campaign', 'cards'] },
  { name: '5 Jan 00:00 — Behind the Pitch', now: '2027-01-05T00:00:30+07:00', live: ['campaign', 'cards', 'fortune', 'decks'] },
  { name: '11 Jan 00:00 — MSC Weekly', now: '2027-01-11T00:00:30+07:00', live: FEATURES },
  { name: '11 Jan — fortune killed', now: '2027-01-11T12:00:00+07:00', killed: ['fortune'], live: ['campaign', 'cards', 'decks', 'weekly'] },
  { name: '1 Feb — 2027 template over', now: '2027-02-01T00:00:30+07:00', live: FEATURES },
  // Mistakes that must not open anything early:
  { name: '1 Jan 09:00 — approved for 1 Dec + LAUNCHED_FEATURES=all', now: '2027-01-01T09:00:00+07:00', rows: '2026-12-01T00:00:00+07:00', env: FEATURES.join(','), live: ['campaign', 'cards', 'fortune'] },
  { name: '28 Dec — approved for 1 Dec + LAUNCHED_FEATURES=all', now: '2026-12-28T12:00:00+07:00', rows: '2026-12-01T00:00:00+07:00', env: FEATURES.join(','), live: ['fortune'] },
]

const only = process.env.ONLY ? new RegExp(process.env.ONLY) : null
try {
  for (const s of SCENARIOS) {
    if (only && !only.test(s.name)) continue
    const before = pass + failures.length
    await scenario(s)
    console.log(`${s.name.padEnd(62)} ${pass + failures.length - before} checks`)
  }
} finally {
  await stopServer()
  // Leave every feature hidden again, as shipped.
  await db.from('feature_releases').update({ approved: false, killed: false }).in('key', FEATURES)
}
console.log(`\n${pass} passed, ${failures.length} failed`)
for (const f of failures.slice(0, 80)) console.log('  ✗ ' + f)
process.exit(failures.length ? 1 : 0)
