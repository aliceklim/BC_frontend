import { describe, expect, it } from 'vitest'
import { compareDates, formatDate, parseBackendDate } from './dates'

describe('parseBackendDate', () => {
  it('reads the list format, with months starting at 1', () => {
    expect(parseBackendDate([2026, 12, 26, 21, 24, 51, 179007000])).toEqual(new Date(2026, 11, 26, 21, 24, 51, 179))
  })

  it('reads a list without seconds, which the backend sends when they are zero', () => {
    expect(parseBackendDate([2026, 12, 26, 21, 24])).toEqual(new Date(2026, 11, 26, 21, 24))
  })

  it('reads the text format', () => {
    expect(parseBackendDate('2026-12-26T21:24:51')).toEqual(new Date(2026, 11, 26, 21, 24, 51))
  })

  it('returns null for missing or broken values', () => {
    expect(parseBackendDate(null)).toBeNull()
    expect(parseBackendDate('nope')).toBeNull()
    expect(formatDate(undefined)).toBe('')
  })
})

it('orders dates from oldest to newest', () => {
  expect(compareDates([2026, 1, 1], [2026, 1, 2])).toBeLessThan(0)
})
