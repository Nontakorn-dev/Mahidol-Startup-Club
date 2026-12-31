import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import PostPage from '@/components/PostPage'
import ContactButton from '@/components/ContactButton'
import ShareCardButton from '@/components/ShareCardButton'
import { getViewer } from '@/lib/auth'
import { canSee, isLaunched } from '@/lib/features'
import { y2027ThemeOn } from '@/lib/campaign'
import { env } from '@/lib/env'
import { deadlineLine } from '@/lib/format'
import { getCofounderPost } from '@/lib/data/community'
import { STAGES, trackLabel } from '@/lib/constants'

export const dynamic = 'force-dynamic'
export async function generateMetadata({ params }: PageProps<'/cofounder/[id]'>): Promise<Metadata> {
  const post = await getCofounderPost((await params).id, null)
  const title = post?.card.idea_title || 'หา Co-Founder'
  if (!post || post.card.status !== 'open' || !(await isLaunched('cards'))) return { title }
  return { title, openGraph: { title, images: [{ url: `/api/cards/cofounder/${post.card.id}?format=og`, width: 1200, height: 630 }] } }
}

export default async function CofounderPostPage({ params, searchParams }: PageProps<'/cofounder/[id]'>) {
  const { id } = await params
  const justPosted = (await searchParams).card === '1'
  const viewer = await getViewer()
  const post = await getCofounderPost(id, viewer?.userId ?? null)
  if (!post) notFound()
  const { card: c, extra } = post
  const details = [c.problem && `ปัญหาที่ต้องการแก้ไข\n${c.problem}`, extra?.details].filter(Boolean).join('\n\n') || null
  return (
    <PostPage
      kind="cofounder"
      title={c.idea_title || 'หา Co-Founder'}
      lead={c.about}
      author={c.author}
      backHref="/teams?tab=cofounder"
      closed={c.status === 'closed'}
      share={
        c.status === 'open' && (await canSee('cards', viewer)) ? (
          <ShareCardButton kind="cofounder" id={c.id} pageUrl={`${env.siteUrl}/cofounder/${c.id}`} label={c.is_mine ? 'สร้างการ์ดหา Co-Founder' : 'แชร์ประกาศนี้'} y2027={y2027ThemeOn()} autoOpen={justPosted && c.is_mine} />
        ) : undefined
      }
      postedAt={c.created_at}
      loggedIn={Boolean(viewer)}
      details={details}
      detailsHeading="เกี่ยวกับโปรเจกต์"
      contact={extra?.contact ?? null}
      facts={[
        { label: 'ต้องการ Co-Founder ด้าน', value: c.seeking.length ? c.seeking.map((t) => trackLabel(t, c.seeking_domain)).join(' / ') : '—' },
        { label: 'ความเชี่ยวชาญของผู้ลงประกาศ', value: c.my_skills.length ? c.my_skills.map((t) => trackLabel(t, c.my_domain, false)).join(', ') : '—' },
        { label: 'ความคืบหน้า', value: STAGES[c.stage] },
        ...(c.first_goal ? [{ label: 'เป้าหมายแรก', value: c.first_goal }] : []),
        { label: 'เวลาที่ทุ่มเทได้', value: c.commitment || '—' },
        ...(c.closes_on ? [{ label: 'ปิดรับ', value: deadlineLine(c.closes_on) }] : []),
        ...(c.portfolio_url ? [{ label: 'ผลงาน', value: <a href={c.portfolio_url} target="_blank" rel="noopener">{c.portfolio_url.replace(/^https?:\/\//, '')}</a> }] : []),
      ]}
      action={
        c.is_mine ? (
          <Link href="/cofounder/new" className="btn btn-outline btn-pill btn-block">
            แก้ไขประกาศ
          </Link>
        ) : (
          <ContactButton
            targetType="cofounder"
            targetId={c.id}
            kind={c.author.anonymous ? 'intro' : 'message'}
            label={c.author.anonymous ? 'ขอทำความรู้จัก' : 'ส่งข้อความ'}
            targetName={c.author.anonymous ? `ไม่ระบุชื่อ (${c.author.faculty_line})` : c.author.name}
            loggedIn={Boolean(viewer)}
            className="btn-block"
          />
        )
      }
    />
  )
}
