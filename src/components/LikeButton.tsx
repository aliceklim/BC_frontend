import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Fragment, type ReactNode } from 'react'
import { setLiked, type LikeKind, type Likes } from '../api/client'
import { useViewer } from '../user/viewer'
import { ErrorMessage } from './Status'
import { UserName } from './UserName'

const NAMES: Record<LikeKind, string> = { posts: 'post', comments: 'comment', albums: 'album' }

type Props = { kind: LikeKind; /** What is liked, for screen readers. */ text?: string; likes?: Likes; /** More buttons, shown next to this one. */ children?: ReactNode }

/** A like button with the number of likes and the latest people. Missing until the likes are loaded. */
export function LikeButton({ kind, text, likes, children }: Props) {
  const queryClient = useQueryClient()
  const { mutate, isPending, error } = useMutation({
    mutationFn: ({ id, likedByMe }: Likes) => setLiked(kind, id, !likedByMe),
    onSuccess: (updated) => {
      queryClient.setQueriesData<Likes[]>({ queryKey: ['likes', kind] }, (list) =>
        list?.map((item) => (item.id === updated.id ? updated : item)),
      )
      // The author's post list shows the number of likes
      if (kind === 'posts') void queryClient.invalidateQueries({ queryKey: ['posts', 'author'] })
    },
  })
  if (!likes) return children ? <div className="likes">{children}</div> : null

  return (
    <div className="likes">
      <button
        type="button"
        className="secondary like"
        aria-pressed={likes.likedByMe}
        aria-label={`Like ${NAMES[kind]}: ${text}`}
        disabled={isPending}
        onClick={() => mutate(likes)}
      >
        <span aria-hidden="true">{likes.likedByMe ? '♥' : '♡'}</span> {likes.count}
      </button>
      {children}
      {likes.count > 0 && <LikedBy likes={likes} />}
      {error && <ErrorMessage error={error} />}
    </div>
  )
}

function LikedBy({ likes: { count, latestUserIds } }: { likes: Likes }) {
  const { viewerId } = useViewer()
  const others = count - latestUserIds.length
  return (
    <span className="muted">
      Liked by{' '}
      {latestUserIds.map((userId, index) => (
        <Fragment key={userId}>
          {index > 0 && (index === latestUserIds.length - 1 && others === 0 ? ' and ' : ', ')}
          {userId === viewerId ? 'you' : <UserName userId={userId} />}
        </Fragment>
      ))}
      {others > 0 && ` and ${others} ${others === 1 ? 'other' : 'others'}`}
    </span>
  )
}
