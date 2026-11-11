'use server'
import { redirect } from 'next/navigation'
import { updateTag } from 'next/cache'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { actionAdmin } from '@/lib/auth'
import { adminClient } from '@/lib/supabase/admin'
import { audit } from '@/lib/audit'
import { errMsg } from '@/lib/form-errors'
import { slugify } from '@/lib/format'
import { DECK_BUCKET, DECKS_TAG, PREVIEW_BUCKET } from '@/lib/data/decks'
import { DECK_FREE_PAGES } from '@/lib/constants'
import type { PitchDeck } from '@/lib/types'

type State = { error?: string } | null
type Signed = { path: string; token: string }

const MAX_PDF = 50 * 1024 * 1024

/**
 * Step 1 of an upload: signed upload URLs so the browser sends the PDF (up to 50 MB — too big for a
 * server action) and its preview images straight to Storage. Paths share one random key.
 */
export async function prepareDeckUpload(input: { size: number; previews: number; teaser: boolean }): Promise<{ key: string; pdf: Signed; previews: Signed[]; teaser: Signed | null } | { error: string }> {
  try {
    await actionAdmin()
    const v = z
      .object({ size: z.number().int().positive().max(MAX_PDF, 'ไฟล์ PDF ต้องไม่เกิน 50 MB'), previews: z.number().int().min(1).max(DECK_FREE_PAGES), teaser: z.boolean() })
      .parse(input)
    const key = randomUUID()
    const db = adminClient()
    const sign = async (bucket: string, path: string): Promise<Signed> => {
      const { data, error } = await db.storage.from(bucket).createSignedUploadUrl(path)
      if (error || !data) throw new Error('เตรียมอัปโหลดไม่สำเร็จ ลองใหม่อีกครั้ง')
      return { path, token: data.token }
    }
    const [pdf, previews, teaser] = await Promise.all([
      sign(DECK_BUCKET, `${key}.pdf`),
      Promise.all(Array.from({ length: v.previews }, (_, i) => sign(PREVIEW_BUCKET, `${key}/p${i + 1}.jpg`))),
      v.teaser ? sign(PREVIEW_BUCKET, `${key}/teaser.jpg`) : Promise.resolve(null),
    ])
    return { key, pdf, previews, teaser }
  } catch (err) {
    return { error: errMsg(err) }
  }
}

const opt = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null)

const DeckSchema = z.object({
  title: z.string().trim().min(1, 'กรุณากรอกชื่อเด็ค').max(120),
  company: z.string().trim().min(1, 'กรุณากรอกชื่อบริษัท').max(80),
  summary: opt(300),
  lessons: opt(3000),
  industry: opt(40),
  stage: opt(40),
  raised: opt(60),
  year: z.union([z.coerce.number().int().min(1990).max(2100), z.literal('')]).optional().transform((v) => (v === '' || v === undefined ? null : v)),
  source_name: opt(80),
  source_url: z.union([z.url('ลิงก์ที่มาไม่ถูกต้อง').max(500), z.literal('')]).optional().transform((v) => v || null),
  featured: z.boolean(),
})

const UploadSchema = z.object({
  key: z.uuid(),
  file_size: z.number().int().positive().max(MAX_PDF),
  page_count: z.number().int().min(1).max(500),
  previews: z.number().int().min(1).max(DECK_FREE_PAGES),
  teaser: z.boolean(),
})

async function uniqueSlug(base: string, exceptId?: string) {
  const db = adminClient()
  let slug = base
  for (let i = 2; i < 50; i++) {
    const { data } = await db.from('pitch_decks').select('id').eq('slug', slug).maybeSingle()
    if (!data || data.id === exceptId) return slug
    slug = `${base}-${i}`
  }
  return `${base}-${randomUUID().slice(0, 6)}`
}

/** True when every path is really in the bucket (the browser said it uploaded them). */
async function allUploaded(bucket: string, folder: string, names: string[]) {
  // One name (the PDF, in a big bucket root): search for it rather than paging the whole folder.
  const { data } = await adminClient()
    .storage.from(bucket)
    .list(folder, { limit: 100, ...(names.length === 1 ? { search: names[0] } : {}) })
  const have = new Set((data || []).map((f) => f.name))
  return names.every((n) => have.has(n))
}

/** Step 2: save the deck (new, or edit — a new PDF replaces the old files). */
export async function saveDeck(_prev: State, form: FormData): Promise<State> {
  let dest: string
  try {
    const admin = await actionAdmin()
    const db = adminClient()
    const id = String(form.get('id') || '') || null
    const publish = form.get('intent') === 'publish'
    const v = DeckSchema.parse({
      title: form.get('title') ?? '',
      company: form.get('company') ?? '',
      summary: form.get('summary') ?? '',
      lessons: form.get('lessons') ?? '',
      industry: form.get('industry') ?? '',
      stage: form.get('stage') ?? '',
      raised: form.get('raised') ?? '',
      year: form.get('year') ?? '',
      source_name: form.get('source_name') ?? '',
      source_url: form.get('source_url') ?? '',
      featured: form.get('featured') === 'on',
    })
    const rawUpload = String(form.get('upload') || '')
    const upload = rawUpload ? UploadSchema.parse(JSON.parse(rawUpload)) : null

    // …or a deck the owner published on Pitch: we show their official embed, never a copy of the file.
    const embedUrl = String(form.get('embed_url') || '').trim() || null
    if (embedUrl && !/^https:\/\/pitch\.com\/embed\/[a-f0-9-]{36}$/.test(embedUrl)) throw new Error('ลิงก์ฝังต้องเป็นแบบ https://pitch.com/embed/… (Share → Embed ใน Pitch)')
    const cover = form.get('cover')
    const coverFile = cover instanceof File && cover.size > 0 ? cover : null
    if (coverFile && (coverFile.size > 3 * 1024 * 1024 || !/^image\/(jpeg|png|webp)$/.test(coverFile.type))) throw new Error('รูปปกต้องเป็น JPG, PNG หรือ WebP ไม่เกิน 3 MB')
    const pages = Number(form.get('page_count') || 0)

    const existing = id ? ((await db.from('pitch_decks').select('*').eq('id', id).maybeSingle()).data as PitchDeck | null) : null
    if (id && !existing) throw new Error('ไม่พบเด็คนี้')
    if (!existing && !upload && !embedUrl) throw new Error('กรุณาเลือกไฟล์ PDF หรือใส่ลิงก์ฝังจาก Pitch')
    if (!upload && embedUrl && !coverFile && (!existing || existing.file_path)) throw new Error('เด็คแบบลิงก์ฝังต้องมีรูปปก (หน้าแรกของเด็ค)')
    // Files of the old version that this save replaces (deleted after the row is updated)
    let replaced: Pick<PitchDeck, 'file_path' | 'preview_paths' | 'teaser_path'> | null = null

    const row: Record<string, unknown> = { ...v, status: publish ? 'published' : form.get('intent') === 'draft' ? 'draft' : (existing?.status ?? 'draft') }
    if (publish && existing?.status !== 'published') row.published_at = new Date().toISOString()
    if (upload) {
      const previewNames = Array.from({ length: upload.previews }, (_, i) => `p${i + 1}.jpg`)
      const [pdfOk, previewsOk] = await Promise.all([
        allUploaded(DECK_BUCKET, '', [`${upload.key}.pdf`]),
        allUploaded(PREVIEW_BUCKET, upload.key, upload.teaser ? [...previewNames, 'teaser.jpg'] : previewNames),
      ])
      if (!pdfOk || !previewsOk) throw new Error('อัปโหลดไฟล์ยังไม่ครบ ลองเลือกไฟล์ใหม่อีกครั้ง')
      Object.assign(row, {
        file_path: `${upload.key}.pdf`,
        file_size: upload.file_size,
        page_count: upload.page_count,
        preview_paths: previewNames.map((n) => `${upload.key}/${n}`),
        teaser_path: upload.teaser ? `${upload.key}/teaser.jpg` : null,
        embed_url: null,
      })
      if (existing) replaced = existing
    } else if (embedUrl) {
      Object.assign(row, { embed_url: embedUrl, file_path: null, file_size: 0, teaser_path: null })
      if (Number.isInteger(pages) && pages > 0 && pages <= 500) row.page_count = pages
      if (coverFile) {
        const path = `${randomUUID()}/cover.${coverFile.type.split('/')[1]}`
        const { error } = await db.storage.from(PREVIEW_BUCKET).upload(path, coverFile, { contentType: coverFile.type })
        if (error) throw new Error('อัปโหลดรูปปกไม่สำเร็จ')
        row.preview_paths = [path]
        if (existing) replaced = existing // old PDF (if any) + old previews / cover
      }
    }

    let saved: PitchDeck
    if (existing) {
      const { data, error } = await db.from('pitch_decks').update(row).eq('id', existing.id).select('*').single()
      if (error) throw new Error(error.message)
      saved = data as PitchDeck
      if (replaced) await removeFiles(replaced)
    } else {
      row.slug = await uniqueSlug(slugify(`${v.company} ${v.year ?? ''}`.trim() || v.title))
      row.created_by = admin.userId
      const { data, error } = await db.from('pitch_decks').insert(row).select('*').single()
      if (error) throw new Error(error.message)
      saved = data as PitchDeck
    }
    await audit(admin.userId, existing ? 'deck.update' : 'deck.create', { type: 'deck', id: saved.id }, { title: saved.title, status: saved.status })
    updateTag(DECKS_TAG)
    dest = `/admin/decks/${saved.id}?saved=${saved.status}`
  } catch (err) {
    return { error: errMsg(err) }
  }
  redirect(dest)
}

async function removeFiles(d: Pick<PitchDeck, 'file_path' | 'preview_paths' | 'teaser_path'>) {
  const db = adminClient()
  await Promise.all([
    d.file_path ? db.storage.from(DECK_BUCKET).remove([d.file_path]) : Promise.resolve(),
    db.storage.from(PREVIEW_BUCKET).remove([...d.preview_paths, ...(d.teaser_path ? [d.teaser_path] : [])]),
  ])
}

export async function deleteDeck(form: FormData) {
  const admin = await actionAdmin()
  const id = z.uuid().parse(form.get('id'))
  const db = adminClient()
  const { data } = await db.from('pitch_decks').delete().eq('id', id).select('*').maybeSingle()
  if (data) await removeFiles(data as PitchDeck)
  await audit(admin.userId, 'deck.delete', { type: 'deck', id }, { title: (data as PitchDeck | null)?.title ?? null })
  updateTag(DECKS_TAG)
  redirect('/admin/decks')
}
