import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import FortuneGame from '@/components/fortune/FortuneGame'
import { FortuneEmblem } from '@/components/fortune/FortuneView'
import { getViewer } from '@/lib/auth'
import { HIDDEN_METADATA, canOpen, isLaunched } from '@/lib/features'
import { FORTUNES } from '@/lib/fortune'
import { env } from '@/lib/env'

export const dynamic = 'force-dynamic'

const TITLE = 'เซียมซีหาคู่หู 2027 — Founder Fortune'
const DESC = 'ตอบคำถามสั้นๆ รู้ว่าคุณเป็น Founder สายไหน แล้วเขย่าเซียมซีหาคู่หูที่เข้ากับคุณ เล่นฟรี ไม่ต้องล็อกอิน'

export async function generateMetadata(): Promise<Metadata> {
  if (!(await canOpen('fortune', await getViewer()))) return HIDDEN_METADATA
  const live = await isLaunched('fortune')
  return {
    title: TITLE,
    description: DESC,
    // Social preview only once public — crawlers are visitors and must not learn about it earlier.
    openGraph: live ? { title: TITLE, description: DESC, images: [{ url: '/api/fortune/card/all?format=og', width: 1200, height: 630 }] } : undefined,
    robots: live ? undefined : { index: false, follow: false },
  }
}

export default async function FortunePage() {
  const viewer = await getViewer()
  if (!(await canOpen('fortune', viewer))) notFound()
  return (
    <>
      <FortuneGame siteUrl={env.siteUrl} loggedIn={Boolean(viewer)} />
      <section className="ft-all" aria-labelledby="ft-all-title">
        <h2 id="ft-all-title">Founder ทั้ง 8 สาย</h2>
        <div className="ft-all-grid">
          {FORTUNES.map((f) => (
            <Link key={f.key} href={`/fortune/${f.key}`} className="ft-type">
              <FortuneEmblem f={f} size={56} />
              <span>
                <strong>{f.name}</strong>
                <small>{f.th}</small>
              </span>
            </Link>
          ))}
        </div>
        <p className="ft-disclaimer">ทำขึ้นเพื่อความสนุกและชวนคิดเรื่องบทบาทในทีม คำตอบของคุณไม่ถูกบันทึก</p>
      </section>
    </>
  )
}
