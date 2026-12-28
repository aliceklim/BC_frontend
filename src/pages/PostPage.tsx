import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { getComments, getPost, type Comment } from '../api/client'
import { CommentForm } from '../components/CommentForm'
import { HiddenNote } from '../components/HiddenNote'
import { LikeButton } from '../components/LikeButton'
import { OwnCommentActions } from '../components/OwnCommentActions'
import { OwnPostActions } from '../components/OwnPostActions'
import { PostAlbums } from '../components/PostAlbums'
import { PostGallery } from '../components/PostPictures'
import { ErrorMessage, Loading } from '../components/Status'
import { UserName } from '../components/UserName'
import { compareDates, formatDate } from '../lib/dates'
import { useLikes } from '../user/useLikes'
import { useViewer } from '../user/viewer'

export function PostPage() {
  const postId = Number(useParams().postId)
  const { viewerId } = useViewer()
  const navigate = useNavigate()
  const { hash } = useLocation()
  const post = useQuery({ queryKey: ['post', postId], queryFn: () => getPost(postId) })
  const comments = useQuery({
    queryKey: ['comments', postId],
    queryFn: () => getComments(postId),
    select: (list) => list.toSorted((a, b) => compareDates(a.createdAt, b.createdAt)),
  })
  const postLikes = useLikes('posts', [postId])
  const commentLikes = useLikes('comments', comments.data?.flatMap((comment) => comment.id ?? []) ?? [])
  const likes = postLikes.error ? postLikes : commentLikes

  if (post.error) return <ErrorMessage error={post.error} onRetry={() => void post.refetch()} />
  if (!post.data) return <Loading />

  const withOwnActions = ({ id, content, authorId }: Comment, children: ReactNode) =>
    id !== undefined && authorId === viewerId ? (
      <OwnCommentActions postId={postId} comment={{ id, content }}>
        {children}
      </OwnCommentActions>
    ) : (
      children
    )

  const content = (
    <>
      <h1 className="content">{post.data.content}</h1>
      <PostGallery key={postId} postId={postId} ids={post.data.pictureIds} />
      {post.data.hidden && <HiddenNote kind="post" />}
    </>
  )
  return (
    <>
      <article className="post">
        <p className="muted">
          <UserName userId={post.data.authorId} /> · {formatDate(post.data.publishedAt)}
        </p>
        {post.data.authorId === viewerId ? (
          <OwnPostActions
            key={postId}
            post={post.data}
            onDeleted={() => void navigate(`/users/${viewerId}`, { replace: true })}
          >
            {content}
          </OwnPostActions>
        ) : (
          content
        )}
        {post.data.authorId === viewerId && post.data.published && <PostAlbums key={`albums-${postId}`} postId={postId} />}
        <LikeButton key={postId} kind="posts" text={post.data.content} likes={postLikes.likesOf(postId)} />
      </article>
      {likes.error && <ErrorMessage error={likes.error} onRetry={() => void likes.refetch()} />}

      <h2>Comments</h2>
      {comments.error && <ErrorMessage error={comments.error} onRetry={() => void comments.refetch()} />}
      {comments.isPending && <Loading />}
      {comments.data?.length === 0 && <p className="status">No comments yet. Write the first one.</p>}
      <ul className="list">
        {comments.data?.map((comment) => (
          <li key={comment.id} className="comment">
            <span className="muted">
              <UserName userId={comment.authorId} /> · {formatDate(comment.createdAt)}
              {comment.editedAt && <span title={`Edited ${formatDate(comment.editedAt)}`}> · edited</span>}
            </span>
            {withOwnActions(
              comment,
              <>
                <p className="content">{comment.content}</p>
                {comment.hidden && <HiddenNote kind="comment" />}
                <LikeButton kind="comments" text={comment.content} likes={commentLikes.likesOf(comment.id)} />
              </>,
            )}
          </li>
        ))}
      </ul>
      {/* Waits for the comments, because they would push the field down */}
      <CommentForm postId={postId} isFocused={hash === '#comment' && !comments.isPending} />
    </>
  )
}
