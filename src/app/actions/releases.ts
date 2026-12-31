'use server'
import { revalidatePath } from 'next/cache'
import { actionAdmin } from '@/lib/auth'
import { adminClient } from '@/lib/supabase/admin'
import { audit } from '@/lib/audit'
import { FEATURE_KEYS, forgetReleases, type Feature } from '@/lib/features'
import { releaseNow, switchPatch } from '@/lib/release-logic'

/** The on/off switch of one feature. Takes effect at once here, within seconds on other instances. */
export async function setFeature(key: Feature, on: boolean): Promise<{ error?: string }> {
  try {
    const admin = await actionAdmin()
    if (!FEATURE_KEYS.includes(key)) return { error: 'ไม่รู้จักฟีเจอร์นี้' }
    if (typeof on !== 'boolean') return { error: 'สถานะสวิตช์ไม่ถูกต้อง' }
    const db = adminClient()
    const { data: before, error: readError } = await db.from('feature_releases').select('launch_at').eq('key', key).maybeSingle()
    if (readError) return { error: 'บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง' }
    const at = new Date().toISOString()
    const patch = switchPatch(key, on, before?.launch_at, releaseNow())
    const { error } = await db.from('feature_releases').upsert(
      {
        key,
        ...patch,
        approved_by: patch.approved ? admin.userId : null,
        approved_at: patch.approved ? at : null,
        killed_by: patch.killed ? admin.userId : null,
        killed_at: patch.killed ? at : null,
        updated_by: admin.userId,
        updated_at: at,
      },
      { onConflict: 'key' },
    )
    if (error) return { error: 'บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง' }
    await audit(admin.userId, on ? 'release.on' : 'release.off', { type: 'feature', id: key }, on ? { launch_at: patch.launch_at } : undefined)
    forgetReleases()
    revalidatePath('/', 'layout')
    return {}
  } catch (e) {
    return { error: (e as Error).message }
  }
}
