import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { MAX_TEXT_LENGTH, saveRecommendation, type Recommendation, type User } from '../api/client'
import { ErrorMessage } from './Status'

type Props = { user: User & { id: string }; /** The one to change, or nothing for a new one. */ old?: Recommendation; onClose: () => void }

export function RecommendationForm({ user, old, onClose }: Props) {
  const queryClient = useQueryClient()
  const [text, setText] = useState(old?.content ?? '')
  const [confirmed, setConfirmed] = useState(old?.confirmedSkillIds ?? [])
  const skills = user.skills?.flatMap(({ id, title }) => (id ? [{ id, title }] : [])) ?? []
  const content = text.trim()
  const { mutate, isPending, error } = useMutation({
    // Leaves out confirmed skills that the person has removed since then
    mutationFn: () =>
      saveRecommendation(user.id, content, skills.map(({ id }) => id).filter((id) => confirmed.includes(id))),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['recommendations', user.id] })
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
      <label htmlFor="recommendation">Your recommendation</label>
      <textarea
        id="recommendation"
        rows={4}
        autoFocus
        maxLength={MAX_TEXT_LENGTH}
        value={text}
        disabled={isPending}
        onChange={(event) => setText(event.target.value)}
      />
      {skills.length > 0 && (
        <fieldset disabled={isPending}>
          <legend>Skills you can confirm (optional)</legend>
          {skills.map(({ id, title }) => (
            <label key={id}>
              <input
                type="checkbox"
                checked={confirmed.includes(id)}
                onChange={({ target }) =>
                  setConfirmed((ids) => (target.checked ? [...ids, id] : ids.filter((other) => other !== id)))
                }
              />{' '}
              {title}
            </label>
          ))}
        </fieldset>
      )}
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
