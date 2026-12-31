import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import DeckEditor from '@/components/admin/DeckEditor'
import { deleteDeck } from '@/app/actions/decks'
import { requireAdmin } from '@/lib/auth'
import { adminClient } from '@/lib/supabase/admin'
import { previewUrls } from '@/lib/data/decks'
import type { PitchDeck } from '@/lib/types'

export const metadata: Metadata = { title: 'แก้ไข Pitch Deck' }
export const dynamic = 'force-dynamic'

export default async function EditDeckPage({ params, searchParams }: PageProps<'/admin/decks/[id]'>) {
  await requireAdmin()
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()
  const { data } = await adminClient().from('pitch_decks').select('*').eq('id', id).maybeSingle()
  const deck = data as PitchDeck | null
  if (!deck) notFound()
  const saved = (await searchParams).saved
  const urls = await previewUrls(deck.preview_paths)
  return (
    <>
      <DeckEditor deck={deck} previews={deck.preview_paths.map((p) => urls.get(p) ?? '')} saved={typeof saved === 'string' ? saved : undefined} />
      <form action={deleteDeck} className="row" style={{ justifyContent: 'flex-end' }}>
        <input type="hidden" name="id" value={deck.id} />
        <button type="submit" className="btn btn-ghost btn-sm" style={{ color: 'var(--danger)' }}>
          ลบเด็คนี้ (ลบไฟล์ด้วย)
        </button>
      </form>
    </>
  )
}
