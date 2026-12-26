import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { deleteEvent, getEvent, getParticipants, joinEvent, leaveEvent, type AppEvent, type User } from '../api/client'
import { ErrorMessage, Loading } from '../components/Status'
import { UserName } from '../components/UserName'
import { EVENT_TYPES, formatPeriod, isPast } from '../lib/events'
import { useViewer } from '../user/viewer'

export function EventPage() {
  const { eventId = '' } = useParams()
  const { viewerId } = useViewer()
  const event = useQuery({ queryKey: ['events', 'one', eventId], queryFn: () => getEvent(viewerId, eventId) })
  const participants = useQuery({
    queryKey: ['events', 'participants', eventId],
    queryFn: () => getParticipants(viewerId, eventId),
  })

  if (event.error) return <ErrorMessage error={event.error} onRetry={() => void event.refetch()} />
  if (!event.data) return <Loading />

  const { title, description, eventType, location, maxAttendees = 0, eventStatus, userId } = event.data
  return (
    <>
      <h1>{title}</h1>
      <p className="muted">
        {EVENT_TYPES[eventType]} by <UserName userId={userId} />
      </p>
      {description && <p className="content about">{description}</p>}
      <dl className="facts">
        <div>
          <dt>When</dt>
          <dd>{formatPeriod(event.data)}</dd>
        </div>
        <div>
          <dt>Where</dt>
          <dd>{location}</dd>
        </div>
        {participants.data && (
          <div>
            <dt>Places taken</dt>
            <dd>
              {participants.data.length} of {maxAttendees}
            </dd>
          </div>
        )}
      </dl>
      {eventStatus === 'CANCELED' && <p className="status">This event was canceled.</p>}
      {isPast(event.data) && <p className="status">This event is over.</p>}

      {/* The key clears old messages and questions when the acting user changes */}
      <div key={`${viewerId}-${eventId}`} className="event-actions">
        {participants.data && <JoinButton event={event.data} eventId={eventId} participants={participants.data} />}
        {userId === viewerId && <DeleteEvent eventId={eventId} />}
      </div>

      <h2>Who’s going</h2>
      {participants.error && (
        <ErrorMessage error={participants.error} onRetry={() => void participants.refetch()} />
      )}
      {participants.isPending && <Loading />}
      {participants.data?.length === 0 && <p className="status">Nobody yet.</p>}
      <ul className="tags">
        {participants.data?.map(({ id }) => (
          <li key={id}>{id && <UserName userId={id} />}</li>
        ))}
      </ul>
    </>
  )
}

function JoinButton({ event, eventId, participants }: { event: AppEvent; eventId: string; participants: User[] }) {
  const { viewerId } = useViewer()
  const queryClient = useQueryClient()
  const isGoing = participants.some((user) => user.id === viewerId)
  const isFull = participants.length >= (event.maxAttendees ?? 0)
  const { mutate, isPending, error } = useMutation({
    mutationFn: () => (isGoing ? leaveEvent(viewerId, eventId) : joinEvent(viewerId, eventId)),
    // Also after a refusal: someone else may have taken the last place
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['events'] }),
  })

  if (event.eventStatus === 'CANCELED' || isPast(event)) return null
  return (
    <>
      {isGoing || !isFull ? (
        <button type="button" className={isGoing ? 'secondary' : undefined} disabled={isPending} onClick={() => mutate()}>
          {isGoing ? 'Cancel registration' : 'Join event'}
        </button>
      ) : (
        <p className="muted">This event is full.</p>
      )}
      {error && <ErrorMessage error={error} />}
    </>
  )
}

function DeleteEvent({ eventId }: { eventId: string }) {
  const { viewerId } = useViewer()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [isAsking, setIsAsking] = useState(false)
  const { mutate, isPending, error } = useMutation({
    mutationFn: () => deleteEvent(viewerId, eventId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['events', 'list'] })
      void queryClient.invalidateQueries({ queryKey: ['events', 'joined'] })
      void navigate('/events', { replace: true })
    },
  })

  if (!isAsking) {
    return (
      <button type="button" className="secondary" onClick={() => setIsAsking(true)}>
        Delete event
      </button>
    )
  }
  return (
    <div className="question" role="group" aria-label="Delete event">
      <p>Delete this event and all its registrations? You can’t undo this.</p>
      {error && <ErrorMessage error={error} />}
      <div className="actions">
        <button type="button" className="danger" disabled={isPending} onClick={() => mutate()}>
          {isPending ? 'Deleting…' : 'Yes, delete'}
        </button>
        <button type="button" className="secondary" autoFocus disabled={isPending} onClick={() => setIsAsking(false)}>
          Cancel
        </button>
      </div>
    </div>
  )
}
