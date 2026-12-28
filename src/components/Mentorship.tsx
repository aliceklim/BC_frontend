import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import {
  acceptMentorshipRequest,
  askForMentorship,
  declineMentorshipRequest,
  endMentorship,
  getMentorship,
  getOwnMentorshipRequests,
  takeBackMentorshipRequest,
  type MentorshipRequest,
  type MentorshipRole,
  type User,
} from '../api/client'
import { useChange } from '../lib/useChange'
import { fullName, useName } from '../user/useUser'
import { useViewer } from '../user/viewer'
import { DeclineForm, OwnRequests, RequestForm, SentRequest } from './Requests'
import { ErrorMessage, Loading } from './Status'
import { UserName } from './UserName'

type Person = User & { id: string }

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
      {isOwn && (
        <OwnRequests kind="mentorship" load={getOwnMentorshipRequests} onTakeBack={takeBackMentorshipRequest}>
          {(requestId, requesterId) => <Answer requestId={requestId} requesterId={requesterId} />}
        </OwnRequests>
      )}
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
  const { mutate, isPending, error } = useChange('mentorship', () => endMentorship(role, userId))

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

function Answer({ requestId, requesterId }: { requestId: string; requesterId: string }) {
  const name = useName(requesterId)
  const [isDeclining, setIsDeclining] = useState(false)
  const accept = useChange('mentorship', () => acceptMentorshipRequest(requestId))

  if (isDeclining) {
    return (
      <DeclineForm
        kind="mentorship"
        requestId={requestId}
        onDecline={(reason) => declineMentorshipRequest(requestId, reason)}
        onClose={() => setIsDeclining(false)}
      />
    )
  }
  return (
    <>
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
          aria-label={`Decline the mentorship request from ${name}`}
          disabled={accept.isPending}
          onClick={() => setIsDeclining(true)}
        >
          Decline
        </button>
      </div>
      {accept.error && <ErrorMessage error={accept.error} />}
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
        <SentRequest
          kind="mentorship"
          request={request}
          receiverId={user.id}
          onTakeBack={takeBackMentorshipRequest}
        />
      </div>
    )
  }
  if (isWriting) {
    return (
      <RequestForm
        kind="mentorship"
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
