import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { deletePost, editPost, MAX_TEXT_LENGTH, type Post } from '../api/client'
import { useViewer } from '../user/viewer'
import { ErrorMessage } from './Status'

type Props = {
  post: Post
  /** The post as it looks when it is not being edited. */
  children: ReactNode
  /** More buttons, shown before Edit and Delete. */
  actions?: ReactNode
  onDeleted?: () => void
}

/** Shows a post and lets its author edit or delete it. */
export function OwnPostActions({ post, children, actions, onDeleted }: Props) {
  const [mode, setMode] = useState<'view' | 'edit' | 'delete'>('view')
  const backToView = () => setMode('view')

  if (mode === 'edit') return <EditForm post={post} onClose={backToView} />
  return (
    <>
      {children}
      {mode === 'delete' ? (
        <DeleteQuestion post={post} onClose={backToView} onDeleted={onDeleted} />
      ) : (
        <div className="actions">
          {actions}
          <button type="button" className="secondary" onClick={() => setMode('edit')}>
            Edit
          </button>
          <button type="button" className="secondary" onClick={() => setMode('delete')}>
            Delete
          </button>
        </div>
      )}
    </>
  )
}

function EditForm({ post, onClose }: { post: Post; onClose: () => void }) {
  const { viewerId } = useViewer()
  const queryClient = useQueryClient()
  const [text, setText] = useState(post.content)
  const content = text.trim()
  const { mutate, isPending, error } = useMutation({
    mutationFn: () => editPost(viewerId, post.id, content),
    onSuccess: async (updated) => {
      queryClient.setQueryData(['post', post.id], updated)
      await queryClient.invalidateQueries({ queryKey: ['posts'] })
      onClose()
    },
  })

  return (
    <form
      className="text-form"
      onSubmit={(event) => {
        event.preventDefault()
        if (content === post.content) onClose()
        else if (content && !isPending) mutate()
      }}
    >
      <label htmlFor={`edit-${post.id}`}>Edit post</label>
      <textarea
        id={`edit-${post.id}`}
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

function DeleteQuestion({ post, onClose, onDeleted }: { post: Post; onClose: () => void; onDeleted?: () => void }) {
  const { viewerId } = useViewer()
  const queryClient = useQueryClient()
  const { mutate, isPending, error } = useMutation({
    mutationFn: () => deletePost(viewerId, post.id),
    onSuccess: () => {
      onDeleted?.()
      return queryClient.invalidateQueries({ queryKey: ['posts'] })
    },
  })

  return (
    <div className="question" role="group" aria-label="Delete post">
      <p>Delete this post? You can’t undo this in the app.</p>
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
