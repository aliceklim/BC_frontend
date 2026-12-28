import { useQuery } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { MAX_REQUEST_TEXT_LENGTH, type MentorshipRequest, type RecommendationRequest } from '../api/client'
import { formatDate, formatDay } from '../lib/dates'
import { useChange } from '../lib/useChange'
import { useName } from '../user/useUser'
import { ErrorMessage } from './Status'
import { UserName } from './UserName'

/** What requests for mentorship and for recommendations have in common. */
type Request = MentorshipRequest | RecommendationRequest
/** Also the first part of the query keys. */
export type RequestKind = 'mentorship' | 'recommendations'

const NAMES: Record<RequestKind, string> = { mentorship: 'mentorship', recommendations: 'recommendation' }

type OwnRequestsProps<T extends Request> = {
  kind: RequestKind
  load: () => Promise<{ received?: T[]; sent?: T[] }>
  onTakeBack: (receiverId: string) => Promise<void>
  /** The buttons to answer a received request. */
  children: (requestId: string, requesterId: string) => ReactNode
}

/** Requests to you that wait for an answer, and the ones you sent. */
export function OwnRequests<T extends Request>({ kind, load, onTakeBack, children }: OwnRequestsProps<T>) {
  const { data, error, refetch } = useQuery({ queryKey: [kind, 'requests'], queryFn: load })
  const received = data?.received ?? []
  const sent = data?.sent ?? []

  return (
    <>
      {error && <ErrorMessage error={error} onRetry={() => void refetch()} />}
      {received.length > 0 && (
        <>
          <h3>Waiting for your answer</h3>
          <ul className="list" aria-label={`Received ${NAMES[kind]} requests`}>
            {received.map(({ id, requesterId, createdAt, message }) => (
              <li key={id} className="card">
                <span className="muted">
                  {requesterId && <UserName userId={requesterId} />} · {formatDate(createdAt)}
                </span>
                <p className="content">{message}</p>
                {id && requesterId && children(id, requesterId)}
              </li>
            ))}
          </ul>
        </>
      )}
      {sent.length > 0 && (
        <>
          <h3>Your requests</h3>
          <ul className="list" aria-label={`Sent ${NAMES[kind]} requests`}>
            {sent.map((request) => (
              <li key={request.id} className="card">
                {request.receiverId && (
                  <>
                    <UserName userId={request.receiverId} />
                    <SentRequest
                      kind={kind}
                      request={request}
                      receiverId={request.receiverId}
                      onTakeBack={onTakeBack}
                    />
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

type SentRequestProps = {
  kind: RequestKind
  request: Request
  receiverId: string
  onTakeBack: (receiverId: string) => Promise<void>
}

/** Only for the person who asked. */
export function SentRequest({ kind, request, receiverId, onTakeBack }: SentRequestProps) {
  const name = useName(receiverId)
  const { mutate, isPending, error } = useChange(kind, () => onTakeBack(receiverId))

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
          aria-label={`Take back your ${NAMES[kind]} request to ${name}`}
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

type DeclineFormProps = { kind: RequestKind; requestId: string; onDecline: (reason: string) => Promise<void>; onClose: () => void }

export function DeclineForm({ kind, requestId, onDecline, onClose }: DeclineFormProps) {
  return (
    <RequestForm
      kind={kind}
      id={`decline-${requestId}`}
      label="Reason (optional, only they will see it)"
      action="Decline request"
      isOptional
      onSend={onDecline}
      onClose={onClose}
    />
  )
}

type RequestFormProps = {
  kind: RequestKind
  id: string
  label: string
  action: string
  isOptional?: boolean
  /** More fields, shown under the text. */
  children?: ReactNode
  onSend: (text: string) => Promise<void>
  onClose: () => void
}

/** A short text with a button to send it. */
export function RequestForm({ kind, id, label, action, isOptional = false, children, onSend, onClose }: RequestFormProps) {
  const [text, setText] = useState('')
  const { mutate, isPending, error } = useChange(kind, onSend)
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
        maxLength={MAX_REQUEST_TEXT_LENGTH}
        value={text}
        disabled={isPending}
        onChange={(event) => setText(event.target.value)}
      />
      {children}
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
