import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { getEvents, getJoinedEvents, type AppEvent } from '../api/client'
import { ErrorMessage, Loading } from '../components/Status'
import { compareDates } from '../lib/dates'
import { EVENT_TYPES, formatPeriod, isPast } from '../lib/events'
import { useViewer } from '../user/viewer'

export function EventsPage() {
  const { viewerId } = useViewer()
  const events = useQuery({ queryKey: ['events', 'list'], queryFn: () => getEvents(viewerId) })
  const joined = useQuery({ queryKey: ['events', 'joined', viewerId], queryFn: () => getJoinedEvents(viewerId) })
  const joinedIds = new Set(joined.data?.map((event) => event.id))

  const sorted = events.data?.toSorted((a, b) => compareDates(a.startDate, b.startDate)) ?? []
  const upcoming = sorted.filter((event) => !isPast(event))
  const past = sorted.filter(isPast).reverse()

  return (
    <>
      <div className="title-row">
        <h1>Events</h1>
        <Link to="/events/new">Create event</Link>
      </div>
      {events.error && <ErrorMessage error={events.error} onRetry={() => void events.refetch()} />}
      {events.isPending && <Loading />}
      {events.isSuccess && upcoming.length === 0 && <p className="status">No upcoming events. Create the first one.</p>}
      <EventList events={upcoming} joinedIds={joinedIds} />
      {past.length > 0 && (
        <>
          <h2>Past events</h2>
          <EventList events={past} joinedIds={joinedIds} />
        </>
      )}
    </>
  )
}

function EventList({ events, joinedIds }: { events: AppEvent[]; joinedIds: Set<string | undefined> }) {
  return (
    <ul className="list">
      {events.map((event) => (
        <li key={event.id}>
          <Link className="card" to={`/events/${event.id}`}>
            <strong>{event.title}</strong>
            <span>{formatPeriod(event)}</span>
            <span className="muted">
              {[
                EVENT_TYPES[event.eventType],
                event.location,
                event.eventStatus === 'CANCELED' && 'Canceled',
                joinedIds.has(event.id) && 'You’re going',
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
