import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { createDraft, publishPost } from '../api/client'
import { useViewer } from '../user/viewer'
import { ErrorMessage } from './Status'

const MAX_LENGTH = 4096

type Submission = { content: string; publish: boolean }

/** Publishing takes two calls. If the second one fails, the text is kept as a draft. */
async function submitPost(viewerId: string, { content, publish }: Submission): Promise<Error | null> {
  const draft = await createDraft(viewerId, content)
  if (!publish) return null
  try {
    await publishPost(viewerId, draft.id)
    return null
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'unknown error'
    return new Error(`Your post was saved as a draft but could not be published: ${reason}`)
  }
}

export function PostForm() {
  const { viewerId } = useViewer()
  const [text, setText] = useState('')
  const queryClient = useQueryClient()
  const { mutate, isPending, error, data: publishError, variables } = useMutation({
    mutationFn: (submission: Submission) => submitPost(viewerId, submission),
    onSuccess: () => {
      setText('')
      return queryClient.invalidateQueries({ queryKey: ['posts'] })
    },
  })
  const content = text.trim()
  const disabled = !content || isPending
  const problem = error ?? publishError

  return (
    <form
      className="text-form"
      onSubmit={(event) => {
        event.preventDefault()
        if (!disabled) mutate({ content, publish: true })
      }}
    >
      <label htmlFor="new-post">Write a post</label>
      <textarea
        id="new-post"
        rows={4}
        maxLength={MAX_LENGTH}
        value={text}
        disabled={isPending}
        onChange={(event) => setText(event.target.value)}
      />
      {problem && <ErrorMessage error={problem} />}
      <div className="actions">
        <button type="submit" disabled={disabled}>
          {isPending && variables.publish ? 'Publishing…' : 'Publish'}
        </button>
        <button
          type="button"
          className="secondary"
          disabled={disabled}
          onClick={() => mutate({ content, publish: false })}
        >
          {isPending && !variables.publish ? 'Saving…' : 'Save as draft'}
        </button>
      </div>
    </form>
  )
}
