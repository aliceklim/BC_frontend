import { useQueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { deletePost, editPost, type Post } from '../api/client'
import { useViewer } from '../user/viewer'
import { OwnTextActions } from './OwnTextActions'

type Props = { post: Post; children: ReactNode; actions?: ReactNode; onDeleted?: () => void }

/** Shows a post and lets its author edit or delete it. */
export function OwnPostActions({ post, children, actions, onDeleted }: Props) {
  const { viewerId } = useViewer()
  const queryClient = useQueryClient()
  const reloadPosts = () => queryClient.invalidateQueries({ queryKey: ['posts'] })

  return (
    <OwnTextActions
      kind="post"
      id={post.id}
      text={post.content}
      actions={actions}
      onSave={async (text) => {
        queryClient.setQueryData(['post', post.id], await editPost(viewerId, post.id, text))
        await reloadPosts()
      }}
      onDelete={async () => {
        await deletePost(post.id)
        onDeleted?.()
        await reloadPosts()
      }}
    >
      {children}
    </OwnTextActions>
  )
}
