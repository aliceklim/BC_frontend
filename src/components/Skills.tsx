import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { addSkill, removeSkill, type User } from '../api/client'
import { plural } from '../lib/plural'
import { useRecommendationSummary } from '../user/useRecommendationSummary'
import { useViewer } from '../user/viewer'
import { Field } from './Field'
import { ErrorMessage } from './Status'

export function Skills({ user, isOwn }: { user: User & { id: string }; isOwn: boolean }) {
  const { viewerId } = useViewer()
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['user', viewerId] })
  const { data: summary } = useRecommendationSummary(user.id)
  const confirmations = (skillId?: string) =>
    summary?.confirmedSkills?.find((skill) => skill.skillId === skillId)?.count ?? 0
  const [title, setTitle] = useState('')
  const add = useMutation({
    mutationFn: () => addSkill(title.trim()),
    onSuccess: () => {
      setTitle('')
      return refresh()
    },
  })
  const remove = useMutation({ mutationFn: (skillId: string) => removeSkill(skillId), onSuccess: refresh })
  const skills = user.skills?.toSorted((a, b) => (a.title ?? '').localeCompare(b.title ?? '')) ?? []

  if (!isOwn && skills.length === 0) return null
  return (
    <>
      <h2>Skills</h2>
      {skills.length === 0 && <p className="status">No skills yet. Add your first one.</p>}
      <ul className="tags">
        {skills.map(({ id, title: name }) => (
          <li key={id}>
            {name}
            {confirmations(id) > 0 && (
              <span className="muted" title={`Confirmed by ${plural(confirmations(id), 'person', 'people')}`}>
                {' '}
                · {confirmations(id)}
              </span>
            )}
            {isOwn && id && (
              <button
                type="button"
                className="remove"
                aria-label={`Remove ${name}`}
                disabled={remove.isPending}
                onClick={() => remove.mutate(id)}
              >
                ×
              </button>
            )}
          </li>
        ))}
      </ul>
      {remove.error && <ErrorMessage error={remove.error} />}
      {isOwn && (
        <form
          className="add-form"
          onSubmit={(event) => {
            event.preventDefault()
            if (title.trim() && !add.isPending) add.mutate()
          }}
        >
          <Field label="Add a skill" id="skill-title">
            <input id="skill-title" value={title} maxLength={64} onChange={(event) => setTitle(event.target.value)} />
          </Field>
          <button type="submit" disabled={!title.trim() || add.isPending}>
            Add skill
          </button>
          {add.error && <ErrorMessage error={add.error} />}
        </form>
      )}
    </>
  )
}
