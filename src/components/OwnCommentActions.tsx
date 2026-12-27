import { useQueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { deleteComment, editComment } from '../api/client'
import { useViewer } from '../user/viewer'
import { OwnTextActions } from './OwnTextActions'

type Props = { postId: number; comment: { id: number; content: string }; children: ReactNode }

/** Shows a comment and lets its author edit or delete it. */
export function OwnCommentActions({ postId, comment, children }: Props) {
  const { viewerId } = useViewer()
  const queryClient = useQueryClient()
  const reloadComments = () => queryClient.invalidateQueries({ queryKey: ['comments', postId] })

  return (
    <OwnTextActions
      kind="comment"
      id={comment.id}
      text={comment.content}
      onSave={async (text) => {
        await editComment(viewerId, postId, comment.id, text)
        await reloadComments()
      }}
      onDelete={async () => {
        await deleteComment(comment.id)
        // The author's post list shows the number of comments
        void queryClient.invalidateQueries({ queryKey: ['posts'] })
        await reloadComments()
      }}
    >
      {children}
    </OwnTextActions>
  )
}
