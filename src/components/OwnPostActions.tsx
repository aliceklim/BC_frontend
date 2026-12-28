import { useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { addPostPicture, deletePost, deletePostPicture, editPost, type Post } from '../api/client'
import { useViewer } from '../user/viewer'
import { OwnTextActions } from './OwnTextActions'
import { PictureChoice } from './PictureChoice'

type Props = { post: Post; children: ReactNode; actions?: ReactNode; onDeleted?: () => void }

/** Shows a post and lets its author edit or delete it. */
export function OwnPostActions({ post, children, actions, onDeleted }: Props) {
  const { viewerId } = useViewer()
  const queryClient = useQueryClient()
  const [removedIds, setRemovedIds] = useState<string[]>([])
  const [files, setFiles] = useState<File[]>([])
  const reloadPosts = () => queryClient.invalidateQueries({ queryKey: ['posts'] })

  const savePictures = async () => {
    try {
      for (const id of removedIds) {
        await deletePostPicture(post.id, id)
        setRemovedIds((ids) => ids.filter((other) => other !== id))
      }
      // One by one, so that they stay in this order
      for (const file of files) {
        await addPostPicture(post.id, file)
        setFiles((waiting) => waiting.filter((other) => other !== file))
      }
    } finally {
      // Also after an error, because some pictures may have been saved
      await queryClient.invalidateQueries({ queryKey: ['post', post.id] })
    }
  }

  return (
    <OwnTextActions
      kind="post"
      id={post.id}
      text={post.content}
      actions={actions}
      editMore={(isSaving) => (
        <PictureChoice
          saved={{
            postId: post.id,
            ids: post.pictureIds?.filter((id) => !removedIds.includes(id)) ?? [],
            onRemove: (id) => setRemovedIds((ids) => [...ids, id]),
          }}
          files={files}
          onChange={setFiles}
          disabled={isSaving}
        />
      )}
      hasMoreChanges={removedIds.length + files.length > 0}
      onCancel={() => {
        setRemovedIds([])
        setFiles([])
      }}
      onSave={async (text) => {
        try {
          if (text !== post.content) {
            queryClient.setQueryData(['post', post.id], await editPost(viewerId, post.id, text))
          }
          if (removedIds.length + files.length > 0) await savePictures()
        } finally {
          await reloadPosts()
        }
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
