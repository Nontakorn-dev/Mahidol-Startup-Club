// Release-control matrix: Guest / User / Admin × every feature ×
// pre-launch → approved (scheduled) → live → killed → resumed. Checks pages (status + content),
// menus/banners/links, APIs, the sitemap and social-preview tags.
//
// LOCAL ONLY — it rewrites feature_releases. It refuses to run unless the site is on localhost and
// Supabase is the local stack (`supabase start`). Needs a production build running (`next start`)
// with the local env, seeded test users, and their signed-in cookies (Playwright storageState JSON):
//
//   BASE=http://localhost:3100 STATE_DIR=<dir with state-admin.json, state-user.json, ids.json> \
//   MSC_TEST_NOW=2027-01-11T12:00:00+07:00 \
//   NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_SECRET_KEY=… node scripts/test/release-matrix.mjs
//
// Every feature has an earliest launch moment (the latest is 11 Jan 2027), so the server must run
// with the same MSC_TEST_NOW, on or after it — `MSC_TEST_NOW=… next start` (local Supabase only).
//
// ids.json: { user, team, seeker, cofounder } — ids of seeded rows (user = a member with a public profile).
import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'

const BASE = process.env.BASE || 'http://localhost:3100'
const SB = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
if (!/^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(BASE + '/')) throw new Error('refusing: BASE is not localhost')
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(SB)) throw new Error('refusing: Supabase is not the local stack')
const DIR = process.env.STATE_DIR
const ids = JSON.parse(readFileSync(`${DIR}/ids.json`, 'utf8'))
const cookieOf = (k) => JSON.parse(readFileSync(`${DIR}/state-${k}.json`, 'utf8')).cookies.map((c) => `${c.name}=${c.value}`).join('; ')
const ROLES = {
  guest: '',
  user: cookieOf('user'),
  admin: cookieOf('admin'),
}
const db = createClient(SB, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } })
const FEATURES = ['campaign', 'cards', 'fortune', 'decks', 'weekly']
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const NOW = process.env.MSC_TEST_NOW ? Date.parse(process.env.MSC_TEST_NOW) : Date.now()
if (NOW < Date.parse('2027-01-11T00:00:00+07:00')) throw new Error('set MSC_TEST_NOW on/after 2027-01-11 (here and on the server) — features cannot be live before their day')

async function get(path, role, init = {}) {
  const res = await fetch(BASE + path, { redirect: 'manual', ...init, headers: { ...(init.headers || {}), ...(ROLES[role] ? { cookie: ROLES[role] } : {}) } })
  const type = res.headers.get('content-type') || ''
  const body = type.includes('text') || type.includes('json') || type.includes('xml') ? await res.text() : ''
  return { status: res.status, body, headers: res.headers }
}

let pass = 0
const failures = []
function check(name, ok, detail = '') {
  if (ok) pass++
  else failures.push(`${name}${detail ? ` — ${detail}` : ''}`)
}

async function setAll(state) {
  const past = new Date(NOW - 3600_000).toISOString()
  const future = new Date(NOW + 30 * 86400_000).toISOString()
  const row = {
    prelaunch: { approved: false, killed: false, launch_at: future },
    scheduled: { approved: true, killed: false, launch_at: future },
    live: { approved: true, killed: false, launch_at: past },
    killed: { approved: true, killed: true, launch_at: past },
  }[state]
  for (const key of FEATURES) {
    // Fortune has no scheduled state. Keep it off while the calendar features wait.
    const patch = key === 'fortune' && state === 'scheduled' ? { ...row, approved: false } : row
    const { error } = await db.from('feature_releases').update(patch).eq('key', key)
    if (error) throw error
  }
  // Release rows are read again at most every 3 s and never served stale — even for a change made
  // straight in the DB (this one). No warm-up requests: the first request after 3 s must be right.
  await wait(3_200)
}

const NOT_FOUND = 'ไม่พบหน้านี้'
const PAGES = [
  { f: 'campaign', path: '/start-something', marker: 'cmp-hero' },
  { f: 'fortune', path: '/fortune', marker: 'ft-stage' },
  { f: 'fortune', path: '/fortune/builder', marker: 'ft-result' },
  { f: 'decks', path: '/decks', marker: 'deck-card' },
  { f: 'decks', path: '/decks/test-pdf-deck', marker: 'deck-' },
  { f: 'weekly', path: '/weekly', marker: 'weekly-head' },
]
// Text that must never reach a visitor who may not see the feature.
const LEAKS = {
  campaign: ['href="/start-something"', 'cmp-banner', 'cmp-strip teams', 'START 2027'],
  fortune: ['href="/fortune', '/api/fortune'],
  decks: ['href="/decks'],
  weekly: ['href="/weekly"', 'cmp-strip weekly'],
  cards: ['/api/cards/', 'สร้างการ์ด', 'แชร์ประกาศนี้', 'แชร์การ์ด', 'MY 2027 GOAL'],
}
const SURFACES = ['/', '/teams', '/opportunities', `/u/${ids.user}`, `/teams/${ids.team}`, `/teams/looking/${ids.seeker}`, `/cofounder/${ids.cofounder}`, '/search?q=test']

async function scenario(state) {
  await setAll(state)
  const live = state === 'live'
  const surfaceHtml = {}
  for (const role of Object.keys(ROLES)) {
    const sees = live || role === 'admin'
    const tag = `[${state}] ${role}`
    for (const p of PAGES) {
      const r = await get(p.path, role)
      if (sees) check(`${tag} ${p.path} shows`, r.status === 200 && r.body.includes(p.marker) && !r.body.includes(`<title>${NOT_FOUND}`), `status ${r.status}`)
      else {
        check(`${tag} ${p.path} hidden`, (r.status === 404 || r.body.includes(`<title>${NOT_FOUND}`)) && !r.body.includes(p.marker), `status ${r.status}`)
        if (role === 'guest') check(`${tag} ${p.path} real 404 for guests`, r.status === 404, `status ${r.status}`)
        check(`${tag} ${p.path} noindex`, r.status === 404 || r.body.includes('noindex'))
      }
      if (r.status === 200 && !r.body.includes(NOT_FOUND)) {
        const og = /property="og:image"/.test(r.body)
        if (!live && p.f !== 'decks') check(`${tag} ${p.path} no og:image before launch`, !og)
        if (!live) check(`${tag} ${p.path} noindex before launch`, r.body.includes('noindex'))
      }
    }
    // Menus, banners, buttons, links on pages that always exist.
    for (const path of SURFACES) {
      const r = await get(path, role)
      surfaceHtml[`${role} ${path}`] = r.body
      check(`${tag} ${path} loads`, r.status === 200, `status ${r.status}`)
      for (const f of FEATURES) {
        // an admin's shared pages match everybody's, plus fortune and links to the own pages in the account menu
        if (live || (role === 'admin' && ['fortune', 'decks'].includes(f))) continue
        for (const needle of LEAKS[f]) check(`${tag} ${path} no ${f} leak (${needle})`, !r.body.includes(needle))
      }
    }
    // APIs
    const draw = await get('/api/fortune/draw', role, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ answers: [0, 0, 0, 0, 0, 0, 0, 0, 0] }) })
    check(`${tag} POST /api/fortune/draw`, sees ? draw.status === 200 && /"key"/.test(draw.body) : draw.status === 404, `status ${draw.status}`)
    const fcard = await get('/api/fortune/card/builder?format=story', role)
    check(`${tag} fortune card`, sees ? fcard.status === 200 && (fcard.headers.get('content-type') || '').startsWith('image/png') : fcard.status === 404, `status ${fcard.status}`)
    const noCdn = (h) => /private/.test(h.get('cache-control') || '') && /no-cache|no-store/.test(h.get('cache-control') || '') && !/s-maxage|public/.test(h.get('cache-control') || '')
    if (sees) {
      check(`${tag} fortune card never in a shared cache`, noCdn(fcard.headers), fcard.headers.get('cache-control'))
      const again = await get('/api/fortune/card/builder?format=story', role, { headers: { 'if-none-match': fcard.headers.get('etag') || 'x' } })
      check(`${tag} fortune card revalidates (304)`, again.status === 304, `status ${again.status}`)
    } else {
      const stale = await get('/api/fortune/card/builder?format=story', role, { headers: { 'if-none-match': '"fortune-v2-builder-story"' } })
      check(`${tag} fortune card hidden even with a cached copy`, stale.status === 404, `status ${stale.status}`)
    }
    for (const [kind, id] of [['team', ids.team], ['seeker', ids.seeker], ['cofounder', ids.cofounder], ['profile', ids.user]]) {
      const c = await get(`/api/cards/${kind}/${id}?format=story`, role)
      const ok200 = c.status === 200 && (c.headers.get('content-type') || '').startsWith('image/png')
      check(`${tag} card ${kind}`, live ? ok200 : c.status === 404, `status ${c.status}`)
      if (live && ok200) {
        check(`${tag} card ${kind} never in a shared cache`, noCdn(c.headers), c.headers.get('cache-control'))
        const again = await get(`/api/cards/${kind}/${id}?format=story`, role, { headers: { 'if-none-match': c.headers.get('etag') || 'x' } })
        check(`${tag} card ${kind} revalidates (304)`, again.status === 304, `status ${again.status}`)
      }
      if (!live) {
        const stale = await get(`/api/cards/${kind}/${id}?format=story`, role, { headers: { 'if-none-match': '"anything"' } })
        check(`${tag} card ${kind} hidden even with a cached copy`, stale.status === 404, `status ${stale.status}`)
      }
    }
    const y = await get(`/api/cards/team/${ids.team}?format=story&theme=y2027`, role)
    check(`${tag} y2027 card`, live ? y.status === 200 : y.status === 404, `status ${y.status}`)
    const dl = await get('/decks/test-pdf-deck/download', role)
    if (!sees) check(`${tag} deck download hidden`, dl.status === 404, `status ${dl.status}`)
    else if (role === 'guest') check(`${tag} deck download → login`, dl.status >= 300 && dl.status < 400 && /login/.test(dl.headers.get('location') || ''), `status ${dl.status} ${dl.headers.get('location')}`)
    else check(`${tag} deck download → file`, dl.status >= 300 && dl.status < 400 && !/login/.test(dl.headers.get('location') || ''), `status ${dl.status} ${dl.headers.get('location')}`)
    const m = await get('/api/metrics', role, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ m: 'share.copy.fortune' }) })
    check(`${tag} metrics endpoint`, live ? m.status < 300 : m.status === 404 || m.status === 204, `status ${m.status}`)
  }
  // Positive checks for the admin and everyone once live.
  const adminHome = surfaceHtml['admin /']
  check(`[${state}] admin home has the fortune strip`, adminHome.includes('ft-strip'))
  check(`[${state}] admin home has the campaign banner only when live`, live === adminHome.includes('cmp-banner'))
  check(`[${state}] seeker share button for admins only when live`, live === surfaceHtml[`admin /teams/looking/${ids.seeker}`].includes('แชร์ประกาศนี้'))
  check(`[${state}] user /u page goal/cards visible only when live`, live === surfaceHtml[`user /u/${ids.user}`].includes('สร้างการ์ด'))
  if (live) {
    check(`[live] guest home banner`, surfaceHtml['guest /'].includes('cmp-banner'))
    check(`[live] guest nav START 2027`, surfaceHtml['guest /'].includes('href="/start-something"'))
    check(`[live] opportunities weekly strip`, surfaceHtml['guest /opportunities'].includes('cmp-strip weekly'))
    check(`[live] seeker og:image`, /property="og:image" content="[^"]*\/api\/cards\/seeker\//.test(surfaceHtml[`guest /teams/looking/${ids.seeker}`]))
    const fp = await get('/fortune', 'guest')
    check(`[live] fortune og:image`, /property="og:image" content="[^"]*\/api\/fortune\/card\/all/.test(fp.body))
    check(`[live] fortune indexable`, !fp.body.includes('noindex'))
  } else {
    check(`[${state}] guest home: no og leak of campaign`, !/og:image" content="[^"]*fortune/.test(surfaceHtml['guest /']))
  }
  // Pitch Deck previews: signed links only on pages that may show decks; the bucket is private.
  const deckList = await get('/decks', 'admin')
  check(`[${state}] deck covers use signed links`, /object(\/|%2F)sign(\/|%2F)deck-previews/.test(deckList.body), 'no signed preview URL in /decks')
  check(`[${state}] no public deck preview links`, !/object(\/|%2F)public(\/|%2F)deck-previews/.test(deckList.body + surfaceHtml['admin /']))
  const { data: dk } = await db.from('pitch_decks').select('preview_paths').eq('slug', 'test-pdf-deck').single()
  const pub = await fetch(`${SB}/storage/v1/object/public/deck-previews/${dk.preview_paths[0]}`)
  check(`[${state}] deck preview not readable by public URL`, pub.status >= 400, `status ${pub.status}`)
  const sm = await get('/sitemap.xml', 'guest')
  for (const path of ['/start-something', '/fortune', '/fortune/builder', '/weekly', '/decks']) {
    check(`[${state}] sitemap ${live ? 'has' : 'omits'} ${path}`, live === sm.body.includes(`${path}</loc>`))
  }
  const robots = await get('/robots.txt', 'guest')
  check(`[${state}] robots.txt ok`, robots.status === 200)
  // The admin pages stay admin-only in every state.
  for (const role of ['guest', 'user']) {
    for (const path of ['/admin/releases', '/admin/weekly']) {
      const r = await get(path, role)
      check(`[${state}] ${role} ${path} blocked`, r.status >= 300 && r.status < 400, `status ${r.status}`)
    }
  }
  const ar = await get('/admin/releases', 'admin')
  check(`[${state}] admin /admin/releases`, ar.status === 200 && ar.body.includes('role="switch"'))
}

const states = (process.env.STATES || 'prelaunch,scheduled,live,killed,live').split(',')
for (const s of states) {
  const before = pass + failures.length
  await scenario(s)
  console.log(`${s.padEnd(10)} ${pass + failures.length - before} checks`)
}
// Leave every feature hidden again, as shipped.
await db.from('feature_releases').update({ approved: false, killed: false }).in('key', FEATURES)
console.log(`\n${pass} passed, ${failures.length} failed`)
for (const f of failures) console.log('  ✗ ' + f)
process.exit(failures.length ? 1 : 0)
