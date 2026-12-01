import assert from 'node:assert/strict'
import { test } from 'node:test'
import { canShiftCalendarMonth, saoPauloToday } from '../../components/calendar-utils.ts'

test('saoPauloToday usa a data de America/Sao_Paulo mesmo quando UTC já virou o dia', () => {
  // 2026-12-01T01:30:00Z corresponde a 2026-11-30 22:30 em São Paulo (UTC-3)
  const today = saoPauloToday(new Date('2026-12-01T01:30:00Z'))
  assert.equal(today.getFullYear(), 2026)
  assert.equal(today.getMonth(), 10)
  assert.equal(today.getDate(), 30)
})

test('canShiftCalendarMonth respeita os limites min e max por mês', () => {
  const focus = new Date(2026, 10, 15) // nov/2026
  const min = new Date(2026, 10, 1) // nov/2026
  const max = new Date(2026, 11, 20) // dez/2026
  assert.equal(canShiftCalendarMonth(focus, -1, min, max), false)
  assert.equal(canShiftCalendarMonth(focus, 1, min, max), true)
  assert.equal(canShiftCalendarMonth(new Date(2026, 11, 10), 1, min, max), false)
  assert.equal(canShiftCalendarMonth(focus, -1, undefined, undefined), true)
})
