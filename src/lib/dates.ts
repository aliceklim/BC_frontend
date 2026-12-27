/**
 * The backend sends dates in two formats: "2026-12-26T21:24:51" in the feed and
 * [2026, 12, 26, 21, 24, 51, 179007000] (last part in nanoseconds) for posts and comments.
 */
export function parseBackendDate(value: unknown): Date | null {
  if (Array.isArray(value) && value.length >= 3) {
    const [year, month, day, hour = 0, minute = 0, second = 0, nanos = 0] = value as number[]
    return new Date(year, month - 1, day, hour, minute, second, Math.floor(nanos / 1_000_000))
  }
  if (typeof value === 'string') {
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? null : date
  }
  return null
}

const format = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' })

export function formatDate(value: unknown): string {
  const date = parseBackendDate(value)
  return date ? format.format(date) : ''
}

const dayFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' })

/** The date without the time. */
export function formatDay(value: unknown): string {
  const date = parseBackendDate(value)
  return date ? dayFormat.format(date) : ''
}

export function compareDates(a: unknown, b: unknown): number {
  return (parseBackendDate(a)?.getTime() ?? 0) - (parseBackendDate(b)?.getTime() ?? 0)
}
