import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import {
  acceptMentorshipRequest,
  askForMentorship,
  declineMentorshipRequest,
  endMentorship,
  getMentorship,
  getOwnMentorshipRequests,
  MAX_MENTORSHIP_TEXT_LENGTH,
  takeBackMentorshipRequest,
  type MentorshipRequest,
  type MentorshipRole,
  type User,
} from '../api/client'
import { formatDate, formatDay } from '../lib/dates'
import { fullName, useUser } from '../user/useUser'
import { useViewer } from '../user/viewer'
import { ErrorMessage, Loading } from './Status'
import { UserName } from './UserName'

type Person = User & { id: string }

/** Changes something about mentorships, then loads all of them again. */
function useChange(change: (text: string) => Promise<void>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: change,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['mentorship'] }),
  })
}

/** Mentors and mentees of this person. Your own profile also has your requests. */
export function Mentorship({ user, isOwn }: { user: Person; isOwn: boolean }) {
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ['mentorship', user.id],
    queryFn: () => getMentorship(user.id),
  })
  const mentorIds = data?.mentorIds ?? []
  const menteeIds = data?.menteeIds ?? []

  return (
    <>
      <h2>Mentorship</h2>
      {isOwn && <OwnRequests />}
      {isPending && <Loading />}
      {error && <ErrorMessage error={error} onRetry={() => void refetch()} />}
      {data && mentorIds.length + menteeIds.length === 0 && <p className="status">No mentors or mentees yet.</p>}
      <People title="Mentors" role="mentors" userIds={mentorIds} isOwn={isOwn} />
      <People title="Mentees" role="mentees" userIds={menteeIds} isOwn={isOwn} />
      {data && !isOwn && <Ask user={user} menteeIds={menteeIds} request={data.myRequest ?? undefined} />}
    </>
  )
}

type PeopleProps = { title: string; role: MentorshipRole; userIds: string[]; isOwn: boolean }

function People({ title, role, userIds, isOwn }: PeopleProps) {
  if (userIds.length === 0) return null
  return (
    <>
      <h3>{title}</h3>
      <ul className="list" aria-label={title}>
        {userIds.map((userId) => (
          <li key={userId} className="comment">
            <UserName userId={userId} />
            {isOwn && <EndMentorship role={role} userId={userId} />}
          </li>
        ))}
      </ul>
    </>
  )
}

function EndMentorship({ role, userId }: { role: MentorshipRole; userId: string }) {
  const name = useName(userId)
  const [isAsking, setIsAsking] = useState(false)
  const { mutate, isPending, error } = useChange(() => endMentorship(role, userId))

  if (!isAsking) {
    return (
      <div className="actions">
        <button
          type="button"
          className="secondary"
          aria-label={`End mentorship with ${name}`}
          onClick={() => setIsAsking(true)}
        >
          End mentorship
        </button>
      </div>
    )
  }
  return (
    <div className="question" role="group" aria-label="End mentorship">
      <p>End the mentorship with {name}?</p>
      {error && <ErrorMessage error={error} />}
      <div className="actions">
        <button type="button" className="danger" disabled={isPending} onClick={() => mutate('')}>
          {isPending ? 'Ending…' : 'Yes, end it'}
        </button>
        <button type="button" className="secondary" autoFocus disabled={isPending} onClick={() => setIsAsking(false)}>
          Cancel
        </button>
      </div>
    </div>
  )
}

/** Requests to you that wait for an answer, and the ones you sent. */
function OwnRequests() {
  const { data, error, refetch } = useQuery({
    queryKey: ['mentorship', 'requests'],
    queryFn: getOwnMentorshipRequests,
  })
  const received = data?.received ?? []
  const sent = data?.sent ?? []

  return (
    <>
      {error && <ErrorMessage error={error} onRetry={() => void refetch()} />}
      {received.length > 0 && (
        <>
          <h3>Waiting for your answer</h3>
          <ul className="list" aria-label="Waiting for your answer">
            {received.map((request) => (
              <li key={request.id} className="card">
                {request.requesterId && request.id && (
                  <ReceivedRequest request={request} requestId={request.id} requesterId={request.requesterId} />
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {sent.length > 0 && (
        <>
          <h3>Your requests</h3>
          <ul className="list" aria-label="Your requests">
            {sent.map((request) => (
              <li key={request.id} className="card">
                {request.receiverId && (
                  <>
                    <UserName userId={request.receiverId} />
                    <SentRequest request={request} receiverId={request.receiverId} />
                  </>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}

type ReceivedRequestProps = { request: MentorshipRequest; requestId: string; requesterId: string }

function ReceivedRequest({ request, requestId, requesterId }: ReceivedRequestProps) {
  const name = useName(requesterId)
  const [isDeclining, setIsDeclining] = useState(false)
  const accept = useChange(() => acceptMentorshipRequest(requestId))

  return (
    <>
      <span className="muted">
        <UserName userId={requesterId} /> · {formatDate(request.createdAt)}
      </span>
      <p className="content">{request.message}</p>
      {isDeclining ? (
        <TextForm
          id={`decline-${requestId}`}
          label="Reason (optional, only they will see it)"
          action="Decline request"
          isOptional
          onSend={(reason) => declineMentorshipRequest(requestId, reason)}
          onClose={() => setIsDeclining(false)}
        />
      ) : (
        <div className="actions">
          <button
            type="button"
            aria-label={`Accept ${name} as your mentee`}
            disabled={accept.isPending}
            onClick={() => accept.mutate('')}
          >
            {accept.isPending ? 'Accepting…' : 'Accept'}
          </button>
          <button
            type="button"
            className="secondary"
            aria-label={`Decline the request from ${name}`}
            disabled={accept.isPending}
            onClick={() => setIsDeclining(true)}
          >
            Decline
          </button>
        </div>
      )}
      {accept.error && <ErrorMessage error={accept.error} />}
    </>
  )
}

/** Only for the person who asked. */
function SentRequest({ request, receiverId }: { request: MentorshipRequest; receiverId: string }) {
  const name = useName(receiverId)
  const { mutate, isPending, error } = useChange(() => takeBackMentorshipRequest(receiverId))

  if (request.status === 'REJECTED') {
    return (
      <>
        <p>Your request was declined. You can ask again on {formatDay(request.askAgainAt)}.</p>
        {request.declineReason && <p className="content muted">Reason: {request.declineReason}</p>}
      </>
    )
  }
  return (
    <>
      <p className="content">{request.message}</p>
      <span className="muted">Waiting for an answer since {formatDate(request.createdAt)}</span>
      <div className="actions">
        <button
          type="button"
          className="secondary"
          aria-label={`Take back your request to ${name}`}
          disabled={isPending}
          onClick={() => mutate('')}
        >
          {isPending ? 'Taking back…' : 'Take back'}
        </button>
      </div>
      {error && <ErrorMessage error={error} />}
    </>
  )
}

/** On someone else's profile: what the logged-in user can do or already did. */
function Ask({ user, menteeIds, request }: { user: Person; menteeIds: string[]; request?: MentorshipRequest }) {
  const { viewerId } = useViewer()
  const [isWriting, setIsWriting] = useState(false)

  if (menteeIds.includes(viewerId)) return null
  if (request) {
    return (
      <div className="card">
        <strong>Your request to be mentored</strong>
        <SentRequest request={request} receiverId={user.id} />
      </div>
    )
  }
  if (isWriting) {
    return (
      <TextForm
        id="mentorship-message"
        label={`What would you like to learn from ${fullName(user)}?`}
        action="Send request"
        onSend={(message) => askForMentorship(user.id, message)}
        onClose={() => setIsWriting(false)}
      />
    )
  }
  return (
    <button type="button" className="secondary" onClick={() => setIsWriting(true)}>
      Ask to be my mentor
    </button>
  )
}

type TextFormProps = {
  id: string
  label: string
  action: string
  isOptional?: boolean
  onSend: (text: string) => Promise<void>
  onClose: () => void
}

function TextForm({ id, label, action, isOptional = false, onSend, onClose }: TextFormProps) {
  const [text, setText] = useState('')
  const { mutate, isPending, error } = useChange(onSend)
  const content = text.trim()
  const canSend = (isOptional || content !== '') && !isPending

  return (
    <form
      className="text-form"
      onSubmit={(event) => {
        event.preventDefault()
        if (canSend) mutate(content, { onSuccess: onClose })
      }}
    >
      <label htmlFor={id}>{label}</label>
      <textarea
        id={id}
        rows={3}
        autoFocus
        maxLength={MAX_MENTORSHIP_TEXT_LENGTH}
        value={text}
        disabled={isPending}
        onChange={(event) => setText(event.target.value)}
      />
      {error && <ErrorMessage error={error} />}
      <div className="actions">
        <button type="submit" disabled={!canSend}>
          {isPending ? 'Sending…' : action}
        </button>
        <button type="button" className="secondary" disabled={isPending} onClick={onClose}>
          Cancel
        </button>
      </div>
    </form>
  )
}

function useName(userId: string): string {
  const { data } = useUser(userId)
  return data ? fullName(data) : 'this person'
}
