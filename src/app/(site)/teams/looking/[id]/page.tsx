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
import { getSeekerPost } from '@/lib/data/community'
import { ROLES, type Role } from '@/lib/constants'

export const dynamic = 'force-dynamic'
export async function generateMetadata({ params }: PageProps<'/teams/looking/[id]'>): Promise<Metadata> {
  const post = await getSeekerPost((await params).id, null)
  const title = 'ประกาศหาทีม'
  // Link previews in LINE / Facebook show the "กำลังหาทีม" card — open posts, once cards are released.
  if (!post || post.card.status !== 'open' || !(await isLaunched('cards'))) return { title }
  return { title, openGraph: { title: `กำลังหาทีม · ${post.card.author.anonymous ? 'สมาชิก Mahidol Startup Club' : post.card.author.name}`, images: [{ url: `/api/cards/seeker/${post.card.id}?format=og`, width: 1200, height: 630 }] } }
}

export default async function SeekerPostPage({ params, searchParams }: PageProps<'/teams/looking/[id]'>) {
  const { id } = await params
  const justPosted = (await searchParams).card === '1'
  const viewer = await getViewer()
  const post = await getSeekerPost(id, viewer?.userId ?? null)
  if (!post) notFound()
  const { card: s, extra } = post
  const showCard = s.status === 'open' && (await canSee('cards', viewer))
  return (
    <PostPage
      kind="seeker"
      title={s.event || s.looking_text !== 'เปิดรับทุกรายการ' ? `ต้องการเข้าร่วมทีม ${s.looking_text}` : 'ต้องการเข้าร่วมทีมแข่ง'}
      author={s.author}
      backHref="/teams?tab=team"
      closed={s.status === 'closed'}
      share={
        showCard ? (
          <ShareCardButton
            kind="seeker"
            id={s.id}
            pageUrl={`${env.siteUrl}/teams/looking/${s.id}`}
            label={s.is_mine ? 'สร้างการ์ดหาทีมของฉัน' : 'แชร์ประกาศนี้'}
            y2027={y2027ThemeOn()}
            autoOpen={justPosted && s.is_mine}
            goal={s.is_mine ? (viewer?.profile.goal_2027 ?? null) : null}
            canEditGoal={s.is_mine && !s.author.anonymous}
          />
        ) : undefined
      }
      postedAt={s.created_at}
      loggedIn={Boolean(viewer)}
      details={extra?.details ?? null}
      detailsHeading="เกี่ยวกับผู้สมัคร"
      contact={extra?.contact ?? null}
      facts={[
        { label: 'รายการแข่งขันที่สนใจ', value: s.event ? <Link href={`/opportunities/${s.event.slug}`}>{s.event.title}</Link> : s.looking_text },
        { label: 'ทักษะ', value: s.skills.length ? s.skills.map((k) => ROLES[k as Role] ?? k).join(', ') : '—' },
      ]}
      action={
        s.is_mine ? (
          <Link href={`/teams/looking/${s.id}/edit`} className="btn btn-outline btn-pill btn-block">
            แก้ไขประกาศ
          </Link>
        ) : (
          <ContactButton
            targetType="seeker"
            targetId={s.id}
            kind={s.author.anonymous ? 'intro' : 'message'}
            label={s.author.anonymous ? 'ขอทำความรู้จัก' : 'ส่งข้อความ'}
            targetName={s.author.anonymous ? `ไม่ระบุชื่อ (${s.author.faculty_line})` : s.author.name}
            loggedIn={Boolean(viewer)}
            className="btn-block"
          />
        )
      }
    />
  )
}
