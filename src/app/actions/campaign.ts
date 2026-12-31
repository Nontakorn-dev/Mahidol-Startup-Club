'use server'
import { revalidatePath } from 'next/cache'
import { actionViewer } from '@/lib/auth'
import { canSee } from '@/lib/features'
import { adminClient } from '@/lib/supabase/admin'
import { isAbusive } from '@/lib/ai/guard'
import { bump } from '@/lib/metrics'
import { GOAL_2027_MAX } from '@/lib/constants'

type Result = { ok: true; goal: string | null } | { ok: false; error: string }

/** "My 2027 Goal" — one line on the member's public profile and their 2027 share card. Empty = remove. */
export async function saveGoal2027(raw: string): Promise<Result> {
  try {
    const viewer = await actionViewer()
    if (!(await canSee('cards', viewer))) return { ok: false, error: 'ยังไม่เปิดให้ใช้งาน' }
    const goal = String(raw ?? '')
      .normalize('NFC')
      .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
    if ([...goal].length > GOAL_2027_MAX) return { ok: false, error: `ไม่เกิน ${GOAL_2027_MAX} ตัวอักษร` }
    if (/https?:\/\/|www\.|[\w.+-]+@[\w-]+\.\w/i.test(goal)) return { ok: false, error: 'ใส่ลิงก์หรืออีเมลในเป้าหมายไม่ได้' }
    if (goal && isAbusive(goal)) return { ok: false, error: 'ข้อความนี้ใช้ไม่ได้ ลองเขียนใหม่' }
    const { error } = await adminClient().from('profiles').update({ goal_2027: goal || null }).eq('id', viewer.userId)
    if (error) return { ok: false, error: 'บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง' }
    if (goal) bump('goal.saved', viewer)
    revalidatePath('/me')
    revalidatePath(`/u/${viewer.userId}`)
    return { ok: true, goal: goal || null }
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  }
}
