import 'server-only'
import { after } from 'next/server'
import { adminClient } from '@/lib/supabase/admin'
import type { Viewer } from '@/lib/auth'

/**
 * Campaign KPI counter (table campaign_metrics: day × metric → count, no user ids). Runs after the
 * response; never fails the request. Admins are not counted, so pre-launch testing leaves no trace.
 */
export function bump(metric: string, viewer: Viewer | null, by = 1) {
  if (viewer?.profile.role === 'admin') return
  if (!/^[a-z0-9_.:-]{1,60}$/.test(metric)) return
  after(async () => {
    try {
      await adminClient().rpc('bump_campaign_metric', { p_metric: metric, p_by: by })
    } catch {
      /* counters are best-effort */
    }
  })
}

/** Metric names the browser may report (share buttons, CTAs) — anything else is ignored. */
export const CLIENT_METRIC = /^(share\.(native|line|copy|download)\.(profile|team|cofounder|seeker|fortune)|cta\.[a-z0-9_]{1,30}|goal\.saved)$/
