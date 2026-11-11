import type { Metadata } from 'next'
import DeckEditor from '@/components/admin/DeckEditor'
import { requireAdmin } from '@/lib/auth'

export const metadata: Metadata = { title: 'เพิ่ม Pitch Deck' }

export default async function NewDeckPage() {
  await requireAdmin()
  return <DeckEditor previews={[]} />
}
