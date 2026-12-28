import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import {
  getOwnRecommendationRequests,
  MAX_TEXT_LENGTH,
  saveRecommendation,
  type Recommendation,
  type User,
} from '../api/client'
import { SkillChoice } from './SkillChoice'
import { ErrorMessage } from './Status'

type Props = { user: User & { id: string }; /** The one to change, or nothing for a new one. */ old?: Recommendation; onClose: () => void }

export function RecommendationForm({ user, old, onClose }: Props) {
  const queryClient = useQueryClient()
  const [text, setText] = useState(old?.content ?? '')
  const [confirmed, setConfirmed] = useState(old?.confirmedSkillIds ?? [])
  const skills = user.skills?.flatMap(({ id, title }) => (id ? [{ id, title }] : [])) ?? []
  const content = text.trim()
  const requests = useQuery({
    queryKey: ['recommendations', 'requests'],
    queryFn: getOwnRecommendationRequests,
    enabled: !old,
  })
  const request = old ? undefined : requests.data?.received?.find(({ requesterId }) => requesterId === user.id)
  const requested = skills.filter(({ id }) => request?.skillIds?.includes(id))
  const fieldId = `recommendation-${user.id}`
  const { mutate, isPending, error } = useMutation({
    // Leaves out confirmed skills that the person has removed since then
    mutationFn: () =>
      saveRecommendation(user.id, content, skills.map(({ id }) => id).filter((id) => confirmed.includes(id))),
    onSuccess: async () => {
      // All of them, because a new recommendation also closes the request for it
      await queryClient.invalidateQueries({ queryKey: ['recommendations'] })
      onClose()
    },
  })

  return (
    <form
      className="text-form"
      onSubmit={(event) => {
        event.preventDefault()
        if (content && !isPending) mutate()
      }}
    >
      <label htmlFor={fieldId}>Your recommendation</label>
      <textarea
        id={fieldId}
        rows={4}
        autoFocus
        maxLength={MAX_TEXT_LENGTH}
        value={text}
        disabled={isPending}
        onChange={(event) => setText(event.target.value)}
      />
      {requested.length > 0 && (
        <p className="muted">They would like you to confirm: {requested.map(({ title }) => title).join(', ')}</p>
      )}
      <SkillChoice
        legend="Skills you can confirm (optional)"
        skills={skills}
        chosen={confirmed}
        disabled={isPending}
        onChange={setConfirmed}
      />
      {error && <ErrorMessage error={error} />}
      <div className="actions">
        <button type="submit" disabled={!content || isPending}>
          {isPending ? 'Saving…' : 'Save'}
        </button>
        <button type="button" className="secondary" disabled={isPending} onClick={onClose}>
          Cancel
        </button>
      </div>
    </form>
  )
}
