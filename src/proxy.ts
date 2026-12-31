import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'
import { RELEASE_COLUMNS, cachedReleases, gatedFeature, releaseNow, releaseState, type ReleaseRow } from '@/lib/release-logic'

// Keeps the Supabase session cookie fresh. getClaims() verifies the JWT locally (ES256 keys,
// JWKS cached) and only calls Supabase Auth when the access token has expired and must be
// refreshed — so normal page views cost no Auth request. The visitor's IP is forwarded so the
// per-IP refresh limit applies to each user rather than to Vercel's shared IP.
// Old production address → the custom domain, once NEXT_PUBLIC_SITE_URL points there.
// Preview deployments and API routes (cron, webhooks) are left alone.
const LEGACY_HOST = 'mahidol-startup-club.vercel.app'
const CANONICAL = (() => {
  try {
    const u = new URL(process.env.NEXT_PUBLIC_SITE_URL || '')
    return u.hostname === LEGACY_HOST || u.hostname === 'localhost' ? null : u
  } catch {
    return null
  }
})()

// Release control (see src/lib/features.ts): pages of a feature that is not live yet answer a real
// 404 to visitors without a session — crawlers, link previews, guests. Signed-in visitors go on to
// the page, which lets admins preview and shows everyone else the not-found page (the page and every
// API check the release again themselves). Rows come from the same per-process memo the app uses
// (read at most every 3 s, never served stale, cleared by the admin actions); a read error keeps
// the page hidden.
async function readReleases(): Promise<ReleaseRow[] | null> {
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data, error } = await db.from('feature_releases').select(RELEASE_COLUMNS).abortSignal(AbortSignal.timeout(3000))
  return error ? null : ((data || []) as ReleaseRow[])
}

async function hiddenFromGuests(pathname: string): Promise<boolean> {
  const f = gatedFeature(pathname)
  if (!f) return false
  const forced = (process.env.LAUNCHED_FEATURES || '').split(',').map((s) => s.trim()).includes(f)
  const rows = await cachedReleases(readReleases)
  return releaseState(f, rows?.find((r) => r.key === f), forced, releaseNow()) !== 'live'
}

export async function proxy(request: NextRequest) {
  if (CANONICAL && request.headers.get('host') === LEGACY_HOST && !request.nextUrl.pathname.startsWith('/api/')) {
    const url = new URL(request.nextUrl.pathname + request.nextUrl.search, CANONICAL)
    return NextResponse.redirect(url, 308)
  }
  const hasSession = request.cookies.getAll().some((c) => c.name.startsWith('sb-'))
  if (!hasSession && (await hiddenFromGuests(request.nextUrl.pathname))) {
    // Rewrite to a path no route matches → the app's not-found page with a 404 status.
    const res = NextResponse.rewrite(new URL('/_msc/not-found', request.url), { status: 404 })
    res.headers.set('x-robots-tag', 'noindex, nofollow')
    res.headers.set('cache-control', 'private, no-store')
    return res
  }
  // No session cookie → nothing to refresh (most anonymous traffic exits here).
  if (!hasSession) return NextResponse.next()

  let response = NextResponse.next({ request })
  const secret = process.env.SUPABASE_SECRET_KEY
  const ip = request.headers.get('x-real-ip') || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, secret || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    global: { headers: secret && ip ? { 'sb-forwarded-for': ip } : {} },
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
      },
    },
  })
  await supabase.auth.getClaims()
  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|assets/|api/line/webhook|api/cron|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)'],
}
