import test from 'node:test'
import assert from 'node:assert/strict'
import { closingTag } from '../../src/lib/format.ts'

const at = (iso: string) => Date.parse(iso)

test('share card closing tag counts Bangkok days', () => {
  const noon = at('2026-12-29T12:00:00+07:00')
  assert.equal(closingTag('2027-01-01', noon)?.live, 'อีก 3 วันปิดรับ')
  assert.equal(closingTag('2027-01-01', noon)?.dated, 'ปิดรับ 1 ม.ค.')
  assert.equal(closingTag('2026-12-29', noon)?.live, 'ปิดรับวันนี้')
  assert.equal(closingTag('2026-12-30', noon)?.live, 'พรุ่งนี้ปิดรับ')
  // just after midnight in Bangkok it is already the next day (still the 28th in UTC)
  assert.equal(closingTag('2026-12-30', at('2026-12-29T00:10:00+07:00'))?.live, 'พรุ่งนี้ปิดรับ')
  // exact closing time from an event
  assert.equal(closingTag({ deadline: '2026-12-31', deadline_at: '2026-12-31T20:00:00+07:00' }, noon)?.live, 'อีก 2 วันปิดรับ')
})

test('share card closing tag: hot within a week, date only when far, nothing when past or unset', () => {
  const noon = at('2026-12-29T12:00:00+07:00')
  assert.equal(closingTag('2027-01-05', noon)?.hot, true)
  assert.equal(closingTag('2027-01-06', noon)?.hot, false)
  assert.equal(closingTag('2027-03-15', noon)?.live, 'ปิดรับ 15 มี.ค.')
  assert.equal(closingTag('2026-12-28', noon), null)
  assert.equal(closingTag(null, noon), null)
})
