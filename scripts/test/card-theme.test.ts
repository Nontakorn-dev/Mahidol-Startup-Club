// The share-card template is picked by date: 2027 Limited Edition through January, classic from 1 Feb (Bangkok).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cardThemeAt } from '../../src/lib/constants.ts'

test('card template switches at midnight 1 Feb 2027, Bangkok time', () => {
  const at = (iso: string) => cardThemeAt(Date.parse(iso))
  assert.equal(at('2026-12-29T12:00:00+07:00'), 'y2027')
  assert.equal(at('2027-01-31T23:59:59+07:00'), 'y2027')
  assert.equal(at('2027-02-01T00:00:00+07:00'), 'classic')
  assert.equal(at('2027-06-01T00:00:00+07:00'), 'classic')
})
