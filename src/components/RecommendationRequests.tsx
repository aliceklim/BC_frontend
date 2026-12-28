import { useState } from 'react'
import {
  askForRecommendation,
  declineRecommendationRequest,
  getOwnRecommendationRequests,
  takeBackRecommendationRequest,
  type RecommendationSummary,
  type User,
} from '../api/client'
import { fullName, useName, useUser } from '../user/useUser'
import { useViewer } from '../user/viewer'
import { RecommendationForm } from './RecommendationForm'
import { DeclineForm, OwnRequests, RequestForm, SentRequest } from './Requests'
import { SkillChoice } from './SkillChoice'

export function OwnRecommendationRequests() {
  return (
    <OwnRequests
      kind="recommendations"
      load={getOwnRecommendationRequests}
      onTakeBack={takeBackRecommendationRequest}
    >
      {(requestId, requesterId) => <Answer requestId={requestId} requesterId={requesterId} />}
    </OwnRequests>
  )
}

function Answer({ requestId, requesterId }: { requestId: string; requesterId: string }) {
  const { data: requester } = useUser(requesterId)
  const name = useName(requesterId)
  const [mode, setMode] = useState<'view' | 'write' | 'decline'>('view')
  const backToView = () => setMode('view')

  if (mode === 'write' && requester) {
    return <RecommendationForm user={{ ...requester, id: requesterId }} onClose={backToView} />
  }
  if (mode === 'decline') {
    return (
      <DeclineForm
        kind="recommendations"
        requestId={requestId}
        onDecline={(reason) => declineRecommendationRequest(requestId, reason)}
        onClose={backToView}
      />
    )
  }
  return (
    <div className="actions">
      <button
        type="button"
        aria-label={`Write a recommendation for ${name}`}
        disabled={!requester}
        onClick={() => setMode('write')}
      >
        Write recommendation
      </button>
      <button
        type="button"
        className="secondary"
        aria-label={`Decline the recommendation request from ${name}`}
        onClick={() => setMode('decline')}
      >
        Decline
      </button>
    </div>
  )
}

/** On someone else's profile: ask them to recommend you, or see what you asked. */
export function AskForRecommendation({ user, summary }: { user: User & { id: string }; summary: RecommendationSummary }) {
  const { viewerId } = useViewer()
  const { data: viewer } = useUser(viewerId)
  const [isWriting, setIsWriting] = useState(false)
  const [skillIds, setSkillIds] = useState<string[]>([])

  if (summary.writtenForMe) return null
  if (summary.myRequest) {
    return (
      <div className="card request">
        <strong>Your request for a recommendation</strong>
        <SentRequest
          kind="recommendations"
          request={summary.myRequest}
          receiverId={user.id}
          onTakeBack={takeBackRecommendationRequest}
        />
      </div>
    )
  }
  if (isWriting) {
    return (
      <RequestForm
        kind="recommendations"
        id="recommendation-request"
        label={`Your message to ${fullName(user)}`}
        action="Send request"
        onSend={(message) => askForRecommendation(user.id, message, skillIds)}
        onClose={() => setIsWriting(false)}
      >
        <SkillChoice
          legend="Skills they should confirm (optional)"
          skills={viewer?.skills}
          chosen={skillIds}
          onChange={setSkillIds}
        />
      </RequestForm>
    )
  }
  return (
    <button type="button" className="secondary request" onClick={() => setIsWriting(true)}>
      Ask for a recommendation
    </button>
  )
}
