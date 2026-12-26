import type { AppEvent } from '../api/client'
import { formatDate, parseBackendDate } from './dates'

export const EVENT_TYPES: Record<AppEvent['eventType'], string> = {
  MEETING: 'Meeting',
  WEBINAR: 'Webinar',
  PRESENTATION: 'Presentation',
  POLL: 'Poll',
  GIVEAWAY: 'Giveaway',
}

export function isPast(event: AppEvent): boolean {
  const end = parseBackendDate(event.endDate)
  return event.eventStatus === 'COMPLETED' || (end !== null && end < new Date())
}

export function formatPeriod(event: AppEvent): string {
  return `${formatDate(event.startDate)} – ${formatDate(event.endDate)}`
}
