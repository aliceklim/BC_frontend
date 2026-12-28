import { useMutation } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { MAX_TEXT_LENGTH } from '../api/client'
import { ErrorMessage } from './Status'

type Props = {
  kind: 'post' | 'comment'
  id: number
  text: string
  /** The post or comment as it looks when it is not being edited. */
  children: ReactNode
  /** More buttons, shown before Edit and Delete. */
  actions?: ReactNode
  onSave: (text: string) => Promise<unknown>
  onDelete: () => Promise<unknown>
}

/** Shows a post or comment and lets its author edit or delete it. */
export function OwnTextActions({ kind, id, text, children, actions, onSave, onDelete }: Props) {
  const [mode, setMode] = useState<'view' | 'edit' | 'delete'>('view')
  const backToView = () => setMode('view')
  // A page can have many comments, so screen readers need to know which one a button belongs to
  const label = (action: string) => (kind === 'comment' ? `${action} comment: ${text}` : undefined)

  if (mode === 'edit') return <EditForm kind={kind} id={id} text={text} onSave={onSave} onClose={backToView} />
  return (
    <>
      {children}
      {mode === 'delete' ? (
        <DeleteQuestion kind={kind} onDelete={onDelete} onClose={backToView} />
      ) : (
        <div className="actions">
          {actions}
          <button type="button" className="secondary" aria-label={label('Edit')} onClick={() => setMode('edit')}>
            Edit
          </button>
          <button type="button" className="secondary" aria-label={label('Delete')} onClick={() => setMode('delete')}>
            Delete
          </button>
        </div>
      )}
    </>
  )
}

type EditFormProps = Pick<Props, 'kind' | 'id' | 'text' | 'onSave'> & { onClose: () => void }

function EditForm({ kind, id, text: oldText, onSave, onClose }: EditFormProps) {
  const [text, setText] = useState(oldText)
  const content = text.trim()
  const { mutate, isPending, error } = useMutation({ mutationFn: () => onSave(content), onSuccess: onClose })
  const fieldId = `edit-${kind}-${id}`

  return (
    <form
      className="text-form"
      onSubmit={(event) => {
        event.preventDefault()
        if (content === oldText) onClose()
        else if (content && !isPending) mutate()
      }}
    >
      <label htmlFor={fieldId}>Edit {kind}</label>
      <textarea
        id={fieldId}
        rows={4}
        autoFocus
        // Start typing after the existing text, not before it
        onFocus={({ target }) => target.setSelectionRange(target.value.length, target.value.length)}
        maxLength={MAX_TEXT_LENGTH}
        value={text}
        disabled={isPending}
        onChange={(event) => setText(event.target.value)}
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

type DeleteQuestionProps = {
  kind: Props['kind'] | 'recommendation' | 'picture' | 'album'
  /** What the person should know before they answer. */
  note?: string
  onDelete: () => Promise<unknown>
  onClose: () => void
}

export function DeleteQuestion({ kind, note, onDelete, onClose }: DeleteQuestionProps) {
  const { mutate, isPending, error } = useMutation({ mutationFn: onDelete })

  return (
    <div className="question" role="group" aria-label={`Delete ${kind}`}>
      <p>
        Delete this {kind}? {note} You can’t undo this{kind === 'post' && ' in the app'}.
      </p>
      {error && <ErrorMessage error={error} />}
      <div className="actions">
        <button type="button" className="danger" disabled={isPending} onClick={() => mutate()}>
          {isPending ? 'Deleting…' : 'Yes, delete'}
        </button>
        <button type="button" className="secondary" autoFocus disabled={isPending} onClick={onClose}>
          Cancel
        </button>
      </div>
    </div>
  )
}
