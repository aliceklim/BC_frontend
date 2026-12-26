import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { createEvent, type AppEvent } from '../api/client'
import { Field } from '../components/Field'
import { ErrorMessage } from '../components/Status'
import { EVENT_TYPES } from '../lib/events'
import { useViewer } from '../user/viewer'

export function NewEventPage() {
  const { viewerId } = useViewer()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [values, setValues] = useState({
    title: '',
    eventType: 'MEETING',
    startDate: '',
    endDate: '',
    location: '',
    maxAttendees: '10',
    description: '',
  })
  const { mutate, isPending, error } = useMutation({
    mutationFn: () =>
      createEvent(viewerId, {
        title: values.title.trim(),
        eventType: values.eventType as AppEvent['eventType'],
        startDate: values.startDate,
        endDate: values.endDate,
        location: values.location.trim(),
        maxAttendees: Number(values.maxAttendees),
        description: values.description.trim(),
      }),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['events', 'list'] })
      void navigate(`/events/${created.id}`, { replace: true })
    },
  })

  const field = (name: keyof typeof values) => ({
    id: `event-${name}`,
    value: values[name],
    onChange: (event: { target: { value: string } }) => setValues({ ...values, [name]: event.target.value }),
  })
  const problem = dateProblem(values.startDate, values.endDate)
  const isComplete = Boolean(
    values.title.trim() && values.location.trim() && values.startDate && values.endDate && values.maxAttendees,
  )

  return (
    <form
      className="fields-form"
      onSubmit={(event) => {
        event.preventDefault()
        if (isComplete && !problem && !isPending) mutate()
      }}
    >
      <h1>Create event</h1>
      <Field label="Title" id="event-title">
        <input {...field('title')} required maxLength={64} />
      </Field>
      <Field label="Type" id="event-eventType">
        <select {...field('eventType')}>
          {Object.entries(EVENT_TYPES).map(([type, label]) => (
            <option key={type} value={type}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Starts" id="event-startDate">
        <input {...field('startDate')} type="datetime-local" required />
      </Field>
      <Field label="Ends" id="event-endDate">
        <input {...field('endDate')} type="datetime-local" required />
      </Field>
      <Field label="Location" id="event-location">
        <input {...field('location')} required maxLength={128} />
      </Field>
      <Field label="Number of places" id="event-maxAttendees">
        <input {...field('maxAttendees')} type="number" required min={1} max={100000} step={1} />
      </Field>
      <Field label="Description (optional)" id="event-description">
        <textarea {...field('description')} rows={4} maxLength={1000} />
      </Field>
      {problem && <ErrorMessage error={new Error(problem)} />}
      {error && <ErrorMessage error={error} />}
      <div className="actions">
        <button type="submit" disabled={!isComplete || Boolean(problem) || isPending}>
          {isPending ? 'Creating…' : 'Create event'}
        </button>
        <Link className="button-link" to="/events">
          Cancel
        </Link>
      </div>
    </form>
  )
}

/** Both values look like "2027-01-10T18:00", in the user's own time. */
function dateProblem(start: string, end: string): string | null {
  if (start && new Date(start) < new Date()) return 'The event must start in the future.'
  if (start && end && end <= start) return 'The event must end after it starts.'
  return null
}
