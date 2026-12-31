// Shared vocabularies. The AI intent parser may only pick values from these lists
// (see Pipeline.html: "ค่าใน JSON ต้องมาจากรายการที่มีอยู่").

export const CATEGORIES = {
  grant: 'ทุนสนับสนุน',
  team_recruit: 'รับสมัครทีม',
  competition: 'การแข่งขัน',
  incubation: 'บ่มเพาะธุรกิจ',
  workshop: 'กิจกรรม / Workshop',
} as const
export type Category = keyof typeof CATEGORIES
export const CATEGORY_KEYS = Object.keys(CATEGORIES) as Category[]

// Team roles — used for "ทักษะที่ทีมมีแล้ว", "ตำแหน่งที่กำลังมองหา" and event tags.
export const ROLES = {
  developer: 'Developer',
  ux_ui: 'UX/UI',
  business: 'Business',
  marketing: 'Marketing',
  data_ai: 'Data / AI',
  hardware: 'Hardware',
  domain_expert: 'Domain expert',
} as const
export type Role = keyof typeof ROLES
export const ROLE_KEYS = Object.keys(ROLES) as Role[]

// Co-founder tracks (coarser than team roles).
export const TRACKS = {
  tech: 'Tech',
  business: 'Business',
  design: 'Design',
  marketing: 'Marketing',
  domain_expert: 'Domain expert',
} as const
export type Track = keyof typeof TRACKS
export const TRACK_KEYS = Object.keys(TRACKS) as Track[]

export const TRACK_SEEK_LABEL: Record<Track, string> = {
  tech: 'Technical co-founder',
  business: 'Business co-founder',
  design: 'Product designer',
  marketing: 'Marketing co-founder',
  domain_expert: 'ผู้เชี่ยวชาญเฉพาะด้าน',
}

/** "Domain expert" with its field when given: "ผู้เชี่ยวชาญด้านการแพทย์". */
export function trackLabel(t: Track, domain: string | null | undefined, seeking = true): string {
  if (t === 'domain_expert' && domain) return `ผู้เชี่ยวชาญด้าน${domain}`
  // Unknown keys (old or hand-edited rows) show as-is rather than breaking a page or a card.
  return (seeking ? TRACK_SEEK_LABEL[t] : TRACKS[t]) ?? String(t)
}

export const STAGES = {
  idea: 'Idea',
  prototype: 'Prototype',
  mvp: 'MVP',
  revenue: 'มีรายได้แล้ว',
} as const
export type Stage = keyof typeof STAGES

export const COMMITMENTS = ['Part-time ระหว่างเรียน', 'Full-time หลังเรียนจบ', 'ยังไม่แน่ใจ — อยากคุยก่อน']

export const FACULTIES = [
  'ICT',
  'วิศวกรรมศาสตร์',
  'วิทยาศาสตร์',
  'วิทยาการจัดการ',
  'แพทยศาสตร์ศิริราชพยาบาล',
  'แพทยศาสตร์โรงพยาบาลรามาธิบดี',
  'ทันตแพทยศาสตร์',
  'เภสัชศาสตร์',
  'พยาบาลศาสตร์',
  'สาธารณสุขศาสตร์',
  'เทคนิคการแพทย์',
  'กายภาพบำบัด',
  'สัตวแพทยศาสตร์',
  'สิ่งแวดล้อมและทรัพยากรศาสตร์',
  'ศิลปศาสตร์',
  'สังคมศาสตร์และมนุษยศาสตร์',
  'วิทยาลัยดุริยางคศิลป์',
  'วิทยาลัยนานาชาติ',
  'วิทยาศาสตร์การกีฬา',
  'อื่นๆ',
]

export const YEARS = ['ปี 1', 'ปี 2', 'ปี 3', 'ปี 4', 'ปี 5', 'ปี 6', 'ป.โท', 'ป.เอก', 'บัณฑิตจบใหม่', 'บุคลากร']

export const CAMPUSES = ['ศาลายา', 'พญาไท', 'บางกอกน้อย', 'กาญจนบุรี', 'นครสวรรค์', 'อำนาจเจริญ', 'Online']

export const NOTIFY_TOPICS = [
  {
    key: 'notify_invites',
    title: 'คำชวนเข้าทีม & คำขอทำความรู้จัก',
    desc: 'เมื่อมีคนชวนคุณเข้าทีม หรือขอทำความรู้จัก',
    recommended: true,
  },
  { key: 'notify_matches', title: 'งานแข่งที่ตรงกับคุณ', desc: 'คัดจากสกิลและความสนใจในโปรไฟล์' },
  { key: 'notify_reminders', title: 'เตือนก่อนปิดรับ', desc: 'งานที่คุณบันทึกไว้ ก่อนปิดรับ 3 วัน' },
  { key: 'notify_announcements', title: 'ประกาศจากชมรม', desc: 'กิจกรรม Workshop และข่าวสำคัญ' },
] as const
export type NotifyTopicKey = (typeof NOTIFY_TOPICS)[number]['key']

export const SOCIAL = {
  openChat: 'https://bit.ly/MahidolStartup',
  instagram: 'https://www.instagram.com/mahidolstartup_official',
  instagramHandle: '@mahidolstartup_official',
}

// Home "เปิดรับสมัครอยู่ตอนนี้": 4 cards on desktop (2×2), the first 3 on phones.
export const HOME_FEATURED_LIMIT = 4
/** On phones the same section is a stack to swipe through, so it can hold more (the rest are hidden in CSS on wider screens). */
export const HOME_STACK_LIMIT = 8

// Pitch Deck library: pages anyone can see before signing in, and industry suggestions.
export const DECK_FREE_PAGES = 4

/** Share cards use the START SOMETHING. 2027 Limited Edition template until this moment (Asia/Bangkok), then the club's classic one. */
export const Y2027_THEME_UNTIL = '2027-02-01T00:00:00+07:00'
/** The one share-card template in use at `now` — picked by date for everyone, never by the user. */
export const cardThemeAt = (now: number): 'y2027' | 'classic' => (now < Date.parse(Y2027_THEME_UNTIL) ? 'y2027' : 'classic')
export const GOAL_2027_MAX = 80
export const DECK_INDUSTRIES = ['Fintech', 'HealthTech', 'EdTech', 'E-commerce', 'SaaS', 'AI', 'Marketplace', 'FoodTech', 'Mobility', 'Social / Media', 'Travel', 'Climate']
