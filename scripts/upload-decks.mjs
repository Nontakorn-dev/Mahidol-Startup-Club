// Publishes the curated Pitch Decks in scripts/data/decks.json to the deck library (/decks).
// For each deck: renders the first pages as public preview images (+ one blurred "locked" teaser),
// uploads the PDF to the private `decks` bucket, and upserts the row by slug. Re-running replaces
// the files of decks that are already there. Needs migration 0028_pitch_decks.
//
// Two kinds of entries:
//   • "file": a PDF the owner released — we host it (private bucket) and render 3 preview pages
//   • "embed_url" + "cover": a deck the owner published on Pitch — we show their official embed to
//     members, store only a cover image, and never copy the deck itself. "pages" = slide count.
//
// Usage:
//   node --env-file=.env.local scripts/upload-decks.mjs scripts/data/decks.json --dir <folder with the files>
//   …add --only slug1,slug2 to process just those, or --dry-run --out <folder> to render previews locally.
import { readFileSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import path from 'node:path'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { createClient } from '@supabase/supabase-js'

const FREE_PAGES = 4 // keep in sync with DECK_FREE_PAGES in src/lib/constants.ts
const args = process.argv.slice(2)
const flag = (name) => {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : undefined
}
const manifest = args.find((a) => a.endsWith('.json'))
const dir = flag('--dir')
const dryRun = args.includes('--dry-run')
const out = flag('--out')
const only = flag('--only')?.split(',').map((x) => x.trim())
if (!manifest || !dir) throw new Error('Usage: scripts/upload-decks.mjs scripts/data/decks.json --dir <pdf folder> [--dry-run --out <folder>]')
const { decks: all } = JSON.parse(readFileSync(manifest, 'utf8'))
const decks = only ? all.filter((d) => only.includes(d.slug)) : all

async function renderPage(doc, n, width) {
  const page = await doc.getPage(n)
  const base = page.getViewport({ scale: 1 })
  const viewport = page.getViewport({ scale: width / base.width })
  const canvas = createCanvas(Math.round(viewport.width), Math.round(viewport.height))
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  await page.render({ canvasContext: ctx, viewport, canvas }).promise
  return canvas
}

async function previews(pdfBytes) {
  const doc = await getDocument({ data: new Uint8Array(pdfBytes), verbosity: 0 }).promise
  const pages = doc.numPages
  const shown = Math.min(FREE_PAGES, pages)
  const images = []
  for (let i = 1; i <= shown; i++) images.push(await (await renderPage(doc, i, 1280)).encode('jpeg', 85))
  let teaser = null
  if (pages > shown) {
    // Tiny render scaled up: unreadable on purpose, it only says "there's more".
    const tiny = await renderPage(doc, shown + 1, 40)
    const big = createCanvas(640, Math.round((tiny.height / tiny.width) * 640))
    const bctx = big.getContext('2d')
    bctx.imageSmoothingEnabled = true
    bctx.imageSmoothingQuality = 'high'
    bctx.drawImage(tiny, 0, 0, big.width, big.height)
    teaser = await big.encode('jpeg', 70)
  }
  await doc.destroy()
  return { pages, images, teaser }
}

const db = dryRun ? null : createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } })
if (db) {
  const probe = await db.from('pitch_decks').select('id').limit(1)
  if (probe.error) {
    console.error('✗ pitch_decks table missing — apply supabase/migrations/0028_pitch_decks.sql first.\n  ', probe.error.message)
    process.exit(1)
  }
}

async function coverJpeg(file) {
  const img = await loadImage(await readFile(file))
  const w = Math.min(1280, img.width)
  const c = createCanvas(w, Math.round((img.height / img.width) * w))
  const ctx = c.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, c.width, c.height)
  return c.encode('jpeg', 86)
}

async function saveRow(d, files, existing) {
  const row = {
    slug: d.slug,
    title: d.title,
    company: d.company,
    summary: d.summary ?? null,
    lessons: d.lessons ?? null,
    industry: d.industry ?? null,
    stage: d.stage ?? null,
    raised: d.raised ?? null,
    year: d.year ?? null,
    source_name: d.source_name ?? null,
    source_url: d.source_url ?? null,
    featured: Boolean(d.featured),
    ...files,
    status: d.status ?? 'published',
    published_at: existing?.published_at ?? new Date().toISOString(),
  }
  const { error } = existing ? await db.from('pitch_decks').update(row).eq('id', existing.id) : await db.from('pitch_decks').insert(row)
  if (error) throw new Error(`${d.slug}: ${error.message}`)
  if (existing) {
    if (existing.file_path) await db.storage.from('decks').remove([existing.file_path])
    await db.storage.from('deck-previews').remove([...existing.preview_paths, ...(existing.teaser_path ? [existing.teaser_path] : [])])
  }
  console.log(`  ✓ ${existing ? 'updated' : 'added'}`)
}

for (const d of decks) {
  if (d.embed_url) {
    const cover = await coverJpeg(path.join(dir, d.cover))
    console.log(`• ${d.slug}: embed (${d.pages} slides), cover ${(cover.length / 1024).toFixed(0)} KB`)
    if (dryRun) {
      const folder = path.join(out || 'deck-previews', d.slug)
      await mkdir(folder, { recursive: true })
      await writeFile(path.join(folder, 'cover.jpg'), cover)
      continue
    }
    const key = randomUUID()
    const { error } = await db.storage.from('deck-previews').upload(`${key}/cover.jpg`, cover, { contentType: 'image/jpeg' })
    if (error) throw new Error(`upload cover ${d.slug}: ${error.message}`)
    const { data: existing } = await db.from('pitch_decks').select('id, published_at, file_path, preview_paths, teaser_path').eq('slug', d.slug).maybeSingle()
    await saveRow(d, { embed_url: d.embed_url, file_path: null, file_size: 0, page_count: d.pages ?? 0, preview_paths: [`${key}/cover.jpg`], teaser_path: null }, existing)
    continue
  }
  const pdf = await readFile(path.join(dir, d.file))
  if (pdf.length > 50 * 1024 * 1024) throw new Error(`${d.file} is over the 50 MB bucket limit`)
  const { pages, images, teaser } = await previews(pdf)
  console.log(`• ${d.slug}: ${pages} pages, ${images.length} previews${teaser ? ' + teaser' : ''}, ${(pdf.length / 1024 / 1024).toFixed(1)} MB`)

  if (dryRun) {
    const folder = path.join(out || 'deck-previews', d.slug)
    await mkdir(folder, { recursive: true })
    await Promise.all(images.map((b, i) => writeFile(path.join(folder, `p${i + 1}.jpg`), b)))
    if (teaser) await writeFile(path.join(folder, 'teaser.jpg'), teaser)
    continue
  }

  const key = randomUUID()
  const put = async (bucket, p, body, contentType) => {
    const { error } = await db.storage.from(bucket).upload(p, body, { contentType, upsert: false })
    if (error) throw new Error(`upload ${bucket}/${p}: ${error.message}`)
  }
  await put('decks', `${key}.pdf`, pdf, 'application/pdf')
  const previewPaths = []
  for (const [i, b] of images.entries()) {
    const p = `${key}/p${i + 1}.jpg`
    await put('deck-previews', p, b, 'image/jpeg')
    previewPaths.push(p)
  }
  const teaserPath = teaser ? `${key}/teaser.jpg` : null
  if (teaser) await put('deck-previews', teaserPath, teaser, 'image/jpeg')

  const { data: existing } = await db.from('pitch_decks').select('id, published_at, file_path, preview_paths, teaser_path').eq('slug', d.slug).maybeSingle()
  await saveRow(d, { embed_url: null, file_path: `${key}.pdf`, file_size: pdf.length, page_count: pages, preview_paths: previewPaths, teaser_path: teaserPath }, existing)
}
console.log(dryRun ? 'Dry run done — nothing uploaded.' : 'Done. The library refreshes within 60 s (cache tag `decks`).')
