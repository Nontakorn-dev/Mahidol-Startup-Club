import 'server-only'
import { adminClient } from '@/lib/supabase/admin'
import { getCofounderPost, getSeekerPost, getTeamPost, stillOpen } from '@/lib/data/community'
import { env } from '@/lib/env'
import { closingTag, initialOf, isClosed, shortName, type Deadline } from '@/lib/format'
import { ROLES, trackLabel, type Role, type Stage } from '@/lib/constants'
import type { Profile } from '@/lib/types'
import type { ShareCard } from './share-card'

/** Progress as it reads on a card people share (the site's own chips keep the short English terms). */
const CARD_STAGES: Record<Stage, string> = { idea: 'เริ่มจากไอเดีย', prototype: 'กำลังทำต้นแบบ', mvp: 'มี MVP แล้ว', revenue: 'มีรายได้แล้ว' }

/** The "สถานะ" strip: when it closes (or that it's open) + what is still missing. */
function cardStatus(closing: Deadline, need: string): NonNullable<ShareCard['status']> {
  return { closing: closingTag(closing), need }
}

export type CardKind = 'profile' | 'team' | 'cofounder' | 'seeker'
export const CARD_KINDS: CardKind[] = ['profile', 'team', 'cofounder', 'seeker']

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
  if (kind === 'seeker') return seekerCard(id)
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
      .or(stillOpen())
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
    highlight = `${teamName(t.name)}${t.event ? ` · ${t.event.title}` : ''}${roles ? ` — ต้องการ ${roles}` : ''}`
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
    version: `${p.updated_at ?? ''}|${t?.name ?? ''}|${s?.looking_text ?? ''}|${isOwner ? 1 : 0}|${p.goal_2027 ?? ''}`,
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
      goal: p.goal_2027 || null,
      url: `${env.siteUrl}/u/${p.id}`,
      cta: 'สแกนดูโปรไฟล์ & ชวนเข้าทีม',
    } satisfies ShareCard,
  }
}

async function teamCard(id: string) {
  const post = await getTeamPost(id, null)
  if (!post || post.card.status !== 'open') return null
  const t = post.card
  const missing = t.target_size - t.members_count
  const roles = (list: string[]) => list.map((r) => ROLES[r as Role] ?? r)
  return {
    version: `${t.status}|${t.members_count}|${t.name}|${t.pitch}|${t.roles_needed.join()}`,
    card: {
      label: 'TEAM CARD · หาคนร่วมทีม',
      kicker: 'กำลังหาเพื่อนร่วมทีม',
      status: cardStatus(t.closes_on ?? (isClosed(t.event_deadline) ? null : t.event_deadline), missing > 0 ? `ขาดอีก ${missing} คน` : 'ยังขาดคน'),
      title: t.name,
      subtitle: t.pitch,
      avatar: { url: t.author.avatar_url, initial: t.name, square: true },
      highlight: t.event ? `ร่วมแข่ง ${t.event.title}` : t.event_note,
      facts: [
        { label: 'สมาชิกตอนนี้', value: `${t.members_count} จาก ${t.target_size} คน` },
        { label: 'ทีมมีแล้ว', value: t.has_skills.length ? roles(t.has_skills).join(', ') : 'เพิ่งเริ่มตั้งทีม' },
      ],
      chipsLabel: 'ตำแหน่งที่กำลังมองหา',
      chips: roles(t.roles_needed),
      byline: t.author.anonymous ? null : `โดย ${t.author.name}${t.author.faculty_line ? ` · ${t.author.faculty_line}` : ''}`,
      url: `${env.siteUrl}/teams/${t.id}`,
      cta: 'สแกนเพื่อดูประกาศหาทีม',
    } satisfies ShareCard,
  }
}

/** "กำลังหาทีม" — a member looking for a team (seeker post). Anonymous posts carry no name or photo. */
async function seekerCard(id: string) {
  const post = await getSeekerPost(id, null)
  if (!post || post.card.status !== 'open') return null
  const s = post.card
  const anonymous = s.author.anonymous
  let goal: string | null = null
  if (!anonymous && s.author.id) {
    const { data } = await adminClient().from('profiles').select('goal_2027, profile_public').eq('id', s.author.id).maybeSingle()
    if (data?.profile_public) goal = (data.goal_2027 as string | null) || null
  }
  const skills = s.skills.map((k) => ROLES[k as Role] ?? k)
  return {
    version: `${s.status}|${s.looking_text}|${s.skills.join()}|${goal ?? ''}`,
    card: {
      label: 'LOOKING FOR A TEAM',
      kicker: 'กำลังมองหาทีม',
      status: cardStatus(s.event_deadline, 'ยังไม่มีทีม'),
      title: anonymous ? 'สมาชิกที่กำลังหาทีม' : s.author.name,
      subtitle: s.event ? `อยากร่วมทีมแข่ง ${s.event.title}` : s.looking_text !== 'เปิดรับทุกรายการ' ? `อยากร่วมทีม ${s.looking_text}` : 'เปิดรับทุกรายการแข่ง — ชวนเข้าทีมได้เลย',
      meta: s.author.faculty_line || null,
      avatar: { url: anonymous ? null : s.author.avatar_url, initial: anonymous ? '?' : s.author.initial || s.author.name },
      verified: !anonymous && s.author.verified,
      highlight: firstSentence(s.details),
      chipsLabel: 'ทักษะที่พร้อมช่วยทีม',
      chips: skills,
      goal,
      byline: anonymous ? 'ไม่ระบุชื่อ — ทักผ่านเว็บได้โดยไม่เห็นข้อมูลส่วนตัว' : null,
      url: `${env.siteUrl}/teams/looking/${s.id}`,
      cta: 'สแกนเพื่อชวนเข้าทีม',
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
      status: cardStatus(c.closes_on, 'ยังขาดคน'),
      title: c.idea_title || 'กำลังหา Co-Founder',
      subtitle: c.problem || c.about,
      avatar: { url: c.author.avatar_url, initial: c.idea_title || 'C', square: true },
      highlight: c.seeking.length ? `ต้องการ ${c.seeking.map((s) => trackLabel(s, c.seeking_domain)).join(' / ')}` : null,
      facts: [
        { label: 'ความคืบหน้า', value: CARD_STAGES[c.stage] ?? c.stage },
        ...(c.first_goal ? [{ label: 'เป้าหมายแรก', value: c.first_goal }] : c.commitment ? [{ label: 'เวลาที่ทุ่มเทได้', value: c.commitment }] : []),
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

/** "ทีม NovaCare" — without doubling the word when the name already starts with it. */
function teamName(name: string): string {
  return /^(ทีม|team\b)/i.test(name.trim()) ? name.trim() : `ทีม ${name.trim()}`
}
