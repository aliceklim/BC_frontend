import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { completeGoal, createGoal, deleteGoal, type Goal, type User } from '../api/client'
import { useViewer } from '../user/viewer'
import { Field } from './Field'
import { ErrorMessage } from './Status'

/** The backend refuses more goals in progress than this. */
const MAX_ACTIVE_GOALS = 3
const MIN_TITLE_LENGTH = 3

function useRefresh() {
  const { viewerId } = useViewer()
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: ['user', viewerId] })
}

export function Goals({ user, isOwn }: { user: User; isOwn: boolean }) {
  const goals = user.goals ?? []
  const active = goals.filter((goal) => goal.status !== 'COMPLETED')
  const completed = goals.filter((goal) => goal.status === 'COMPLETED')

  if (!isOwn && goals.length === 0) return null
  return (
    <>
      <h2>Goals</h2>
      {goals.length === 0 && <p className="status">No goals yet. Create your first one.</p>}
      <ul className="list">
        {[...active, ...completed].map((goal) => (
          <li key={goal.id} className="card">
            <strong>{goal.title}</strong>
            {goal.description && <p className="content">{goal.description}</p>}
            <span className="muted">{goal.status === 'COMPLETED' ? 'Completed' : 'In progress'}</span>
            {isOwn && goal.id && <GoalActions goal={goal} goalId={goal.id} />}
          </li>
        ))}
      </ul>
      {isOwn &&
        (active.length < MAX_ACTIVE_GOALS ? (
          <GoalForm />
        ) : (
          <p className="muted">
            You can have {MAX_ACTIVE_GOALS} goals in progress. Complete or delete one to add another.
          </p>
        ))}
    </>
  )
}

function GoalActions({ goal, goalId }: { goal: Goal; goalId: string }) {
  const { viewerId } = useViewer()
  const refresh = useRefresh()
  const [isAsking, setIsAsking] = useState(false)
  const complete = useMutation({ mutationFn: () => completeGoal(viewerId, goalId), onSuccess: refresh })
  const remove = useMutation({ mutationFn: () => deleteGoal(viewerId, goalId), onSuccess: refresh })

  if (isAsking) {
    return (
      <div className="question" role="group" aria-label="Delete goal">
        <p>Delete this goal? You can’t undo this.</p>
        {remove.error && <ErrorMessage error={remove.error} />}
        <div className="actions">
          <button type="button" className="danger" disabled={remove.isPending} onClick={() => remove.mutate()}>
            {remove.isPending ? 'Deleting…' : 'Yes, delete'}
          </button>
          <button
            type="button"
            className="secondary"
            autoFocus
            disabled={remove.isPending}
            onClick={() => setIsAsking(false)}
          >
            Cancel
          </button>
        </div>
      </div>
    )
  }
  return (
    <>
      <div className="actions">
        {goal.status !== 'COMPLETED' && (
          <button
            type="button"
            aria-label={`Mark as completed: ${goal.title}`}
            disabled={complete.isPending}
            onClick={() => complete.mutate()}
          >
            Mark as completed
          </button>
        )}
        <button
          type="button"
          className="secondary"
          aria-label={`Delete goal: ${goal.title}`}
          disabled={complete.isPending}
          onClick={() => setIsAsking(true)}
        >
          Delete
        </button>
      </div>
      {complete.error && <ErrorMessage error={complete.error} />}
    </>
  )
}

function GoalForm() {
  const { viewerId } = useViewer()
  const refresh = useRefresh()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const { mutate, isPending, error } = useMutation({
    mutationFn: () => createGoal(viewerId, title.trim(), description.trim()),
    onSuccess: () => {
      setTitle('')
      setDescription('')
      return refresh()
    },
  })
  const isComplete = title.trim().length >= MIN_TITLE_LENGTH

  return (
    <form
      className="fields-form"
      onSubmit={(event) => {
        event.preventDefault()
        if (isComplete && !isPending) mutate()
      }}
    >
      <Field label={`New goal (at least ${MIN_TITLE_LENGTH} letters)`} id="goal-title">
        <input id="goal-title" value={title} maxLength={64} onChange={(event) => setTitle(event.target.value)} />
      </Field>
      <Field label="Details (optional)" id="goal-description">
        <textarea
          id="goal-description"
          rows={2}
          maxLength={1000}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </Field>
      {error && <ErrorMessage error={error} />}
      <div className="actions">
        <button type="submit" disabled={!isComplete || isPending}>
          {isPending ? 'Creating…' : 'Create goal'}
        </button>
      </div>
    </form>
  )
}
