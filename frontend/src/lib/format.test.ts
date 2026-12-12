import { describe, expect, it } from 'vitest'
import { formatDateTime, formatMoney, isStarted } from './format'

describe('formatMoney', () => {
  it('formats major units as US dollars', () => {
    expect(formatMoney(25.5)).toBe('$25.50')
    expect(formatMoney(0)).toBe('$0.00')
  })
})

describe('formatDateTime', () => {
  it('formats an ISO timestamp with a stable locale and timezone', () => {
    const label = formatDateTime('2027-06-01T18:00:00.000Z')

    expect(label).toContain('Jun 1, 2027')
    expect(label).toContain('6:00')
  })
})

describe('isStarted', () => {
  it('compares the event time against now', () => {
    const start = '2027-06-01T18:00:00.000Z'

    expect(isStarted(start, new Date('2027-06-01T19:00:00.000Z').getTime())).toBe(true)
    expect(isStarted(start, new Date('2027-06-01T17:00:00.000Z').getTime())).toBe(false)
  })
})
