import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { addComment, MAX_TEXT_LENGTH } from '../api/client'
import { useViewer } from '../user/viewer'
import { ErrorMessage } from './Status'

export function CommentForm({ postId }: { postId: number }) {
  const { viewerId } = useViewer()
  const [text, setText] = useState('')
  const queryClient = useQueryClient()
  const { mutate, isPending, error } = useMutation({
    mutationFn: (content: string) => addComment(viewerId, postId, content),
    onSuccess: () => {
      setText('')
      // The author's post list shows the number of comments
      void queryClient.invalidateQueries({ queryKey: ['posts'] })
      return queryClient.invalidateQueries({ queryKey: ['comments', postId] })
    },
  })
  const content = text.trim()

  return (
    <form
      className="text-form"
      onSubmit={(event) => {
        event.preventDefault()
        if (content && !isPending) mutate(content)
      }}
    >
      <label htmlFor="comment">Add a comment</label>
      <textarea
        id="comment"
        rows={3}
        maxLength={MAX_TEXT_LENGTH}
        value={text}
        disabled={isPending}
        onChange={(event) => setText(event.target.value)}
      />
      {error && <ErrorMessage error={error} />}
      <button type="submit" disabled={!content || isPending}>
        {isPending ? 'Posting…' : 'Post comment'}
      </button>
    </form>
  )
}
