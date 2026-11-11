import 'server-only'
import { adminClient } from '@/lib/supabase/admin'
import { getCofounderPost, getTeamPost } from '@/lib/data/community'
import { env } from '@/lib/env'
import { initialOf, shortName } from '@/lib/format'
import { ROLES, STAGES, trackLabel, type Role } from '@/lib/constants'
import type { Profile } from '@/lib/types'
import type { ShareCard } from './share-card'

export type CardKind = 'profile' | 'team' | 'cofounder'
export const CARD_KINDS: CardKind[] = ['profile', 'team', 'cofounder']

const isUuid = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)

/**
 * The card for a public profile / open post — the same information its page already shows to
 * anyone, nothing more. Private profiles, closed/removed posts → null. Anonymous posts carry no name.
 * The owner's own profile card shows their full name (it's their business card); others see the
 * short form used everywhere else on the site.
 */
export async function loadCard(kind: CardKind, id: string, viewerId: string | null): Promise<{ card: ShareCard; version: string } | null> {
  if (!isUuid(id)) return null
  if (kind === 'profile') return profileCard(id, viewerId)
  if (kind === 'team') return teamCard(id)
  return cofounderCard(id)
}

async function profileCard(id: string, viewerId: string | null) {
  const db = adminClient()
  const { data } = await db.from('profiles').select('*').eq('id', id).maybeSingle()
  const p = data as (Profile & { updated_at?: string }) | null
  if (!p || p.is_suspended || !p.profile_public) return null
  const [{ data: team }, { data: seeker }] = await Promise.all([
    db
      .from('team_posts')
      .select('name, roles_needed, event:events(title)')
      .eq('owner_id', id)
      .eq('status', 'open')
      .eq('is_anonymous', false)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    db
      .from('seeker_posts')
      .select('looking_text, event:events(title)')
      .eq('owner_id', id)
      .eq('status', 'open')
      .eq('is_anonymous', false)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ])
  const t = team as unknown as { name: string; roles_needed: Role[]; event: { title: string } | null } | null
  const s = seeker as unknown as { looking_text: string; event: { title: string } | null } | null

  const isOwner = viewerId === p.id
  const name = isOwner ? [p.first_name, p.last_name].filter(Boolean).join(' ') || shortName(p.first_name, p.last_name) : shortName(p.first_name, p.last_name)
  let kicker = 'สมาชิก Mahidol Startup Club'
  let highlight: string | null = null
  if (t) {
    kicker = 'กำลังหาคนร่วมทีม'
    const roles = t.roles_needed.map((r) => ROLES[r] ?? r).join(', ')
    highlight = `ทีม ${t.name}${t.event ? ` · ${t.event.title}` : ''}${roles ? ` — ต้องการ ${roles}` : ''}`
  } else if (s) {
    kicker = 'กำลังมองหาทีม'
    highlight = `อยากร่วมทีม${s.event ? ` ${s.event.title}` : ` · ${s.looking_text}`}`
  } else if (p.domain_expertise && p.interests.includes('domain_expert')) {
    highlight = `ผู้เชี่ยวชาญด้าน${p.domain_expertise}`
  }
  const faculty = p.faculty && p.faculty !== 'อื่นๆ' ? (p.faculty.startsWith('วิทยาลัย') ? p.faculty : `คณะ${p.faculty}`) : null
  const meta = [faculty, p.year, p.campus && p.campus !== 'Online' ? `วิทยาเขต${p.campus}` : null]
    .filter(Boolean)
    .join(' · ')

  return {
    version: `${p.updated_at ?? ''}|${t?.name ?? ''}|${s?.looking_text ?? ''}|${isOwner ? 1 : 0}`,
    card: {
      label: 'MEMBER CARD',
      kicker,
      title: name,
      subtitle: p.headline || firstSentence(p.bio),
      meta: meta || null,
      avatar: { url: p.avatar_url, initial: initialOf(p.first_name || name) },
      verified: p.is_verified,
      highlight,
      chipsLabel: 'ทักษะ',
      chips: p.skills,
      listLabel: 'ผลงาน & ประสบการณ์',
      list: p.experiences.map((x) => ({ title: x.title, sub: x.subtitle || null })),
      url: `${env.siteUrl}/u/${p.id}`,
      cta: 'สแกนดูโปรไฟล์ & ชวนเข้าทีม',
    } satisfies ShareCard,
  }
}

async function teamCard(id: string) {
  const post = await getTeamPost(id, null)
  if (!post || post.card.status !== 'open') return null
  const t = post.card
  const roles = (list: string[]) => list.map((r) => ROLES[r as Role] ?? r)
  return {
    version: `${t.status}|${t.members_count}|${t.name}|${t.pitch}|${t.roles_needed.join()}`,
    card: {
      label: 'TEAM CARD · หาคนร่วมทีม',
      kicker: 'ทีมกำลังหาคนร่วมทีม',
      title: `ทีม ${t.name}`,
      subtitle: t.pitch,
      avatar: { url: null, initial: t.name, square: true },
      highlight: t.event ? `ร่วมแข่ง ${t.event.title}` : t.event_note,
      facts: [
        { label: 'สมาชิกตอนนี้', value: `${t.members_count} จาก ${t.target_size} คน` },
        { label: 'ทีมมีแล้ว', value: t.has_skills.length ? roles(t.has_skills).join(', ') : 'เพิ่งเริ่มตั้งทีม' },
      ],
      chipsLabel: 'ตำแหน่งที่กำลังมองหา',
      chips: roles(t.roles_needed),
      byline: t.author.anonymous ? null : `โดย ${t.author.name}${t.author.faculty_line ? ` · ${t.author.faculty_line}` : ''}`,
      url: `${env.siteUrl}/teams/${t.id}`,
      cta: 'สแกนเพื่อขอเข้าร่วมทีม',
    } satisfies ShareCard,
  }
}

async function cofounderCard(id: string) {
  const post = await getCofounderPost(id, null)
  if (!post || post.card.status !== 'open') return null
  const c = post.card
  return {
    version: `${c.status}|${c.idea_title}|${c.stage}|${c.seeking.join()}`,
    card: {
      label: 'CO-FOUNDER WANTED',
      kicker: 'กำลังหา Co-Founder',
      title: c.idea_title || 'กำลังหา Co-Founder',
      subtitle: c.problem || c.about,
      avatar: { url: null, initial: c.idea_title || 'C', square: true },
      highlight: c.seeking.length ? `ต้องการ ${c.seeking.map((s) => trackLabel(s, c.seeking_domain)).join(' / ')}` : null,
      facts: [
        { label: 'ความคืบหน้า', value: STAGES[c.stage] },
        ...(c.commitment ? [{ label: 'เวลาที่ทุ่มเทได้', value: c.commitment }] : []),
      ],
      chipsLabel: 'ความเชี่ยวชาญของผู้ก่อตั้ง',
      chips: c.my_skills.map((s) => trackLabel(s, c.my_domain, false)),
      byline: c.author.anonymous
        ? c.author.faculty_line
          ? `ผู้ก่อตั้งไม่ระบุชื่อ · ${c.author.faculty_line}`
          : null
        : `โดย ${c.author.name}${c.author.faculty_line ? ` · ${c.author.faculty_line}` : ''}`,
      url: `${env.siteUrl}/cofounder/${c.id}`,
      cta: 'สแกนเพื่อคุยเรื่องไอเดียนี้',
    } satisfies ShareCard,
  }
}

function firstSentence(text: string | null | undefined): string | null {
  const t = (text || '').trim()
  if (!t) return null
  const first = t.split(/\n+/)[0]
  return first.length > 160 ? `${first.slice(0, 157)}…` : first
}
