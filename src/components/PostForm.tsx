import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { addPostPicture, createDraft, MAX_TEXT_LENGTH, publishPost } from '../api/client'
import { useViewer } from '../user/viewer'
import { PictureChoice } from './PictureChoice'
import { ErrorMessage } from './Status'

type Submission = { content: string; pictures: File[]; publish: boolean }

/** This takes several calls. If one of them fails, the post is kept as a draft with everything saved so far. */
async function submitPost(viewerId: string, { content, pictures, publish }: Submission): Promise<Error | null> {
  const draft = await createDraft(viewerId, content)
  let problem = 'not all pictures could be added'
  try {
    // One by one, so that they stay in this order
    for (const picture of pictures) await addPostPicture(draft.id, picture)
    problem = 'could not be published'
    if (publish) await publishPost(draft.id)
    return null
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'unknown error'
    return new Error(`Your post was saved as a draft but ${problem}: ${reason}`)
  }
}

export function PostForm() {
  const { viewerId } = useViewer()
  const [text, setText] = useState('')
  const [pictures, setPictures] = useState<File[]>([])
  const queryClient = useQueryClient()
  const { mutate, isPending, error, data: publishError, variables } = useMutation({
    mutationFn: (submission: Submission) => submitPost(viewerId, submission),
    onSuccess: () => {
      setText('')
      setPictures([])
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
        if (!disabled) mutate({ content, pictures, publish: true })
      }}
    >
      <label htmlFor="new-post">Write a post</label>
      <textarea
        id="new-post"
        rows={4}
        maxLength={MAX_TEXT_LENGTH}
        value={text}
        disabled={isPending}
        onChange={(event) => setText(event.target.value)}
      />
      <PictureChoice files={pictures} onChange={setPictures} disabled={isPending} />
      {problem && <ErrorMessage error={problem} />}
      <div className="actions">
        <button type="submit" disabled={disabled}>
          {isPending && variables.publish ? 'Publishing…' : 'Publish'}
        </button>
        <button
          type="button"
          className="secondary"
          disabled={disabled}
          onClick={() => mutate({ content, pictures, publish: false })}
        >
          {isPending && !variables.publish ? 'Saving…' : 'Save as draft'}
        </button>
      </div>
    </form>
  )
}
