import { useQuery } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router'
import { getComments, getPost } from '../api/client'
import { CommentForm } from '../components/CommentForm'
import { OwnPostActions } from '../components/OwnPostActions'
import { ErrorMessage, Loading } from '../components/Status'
import { UserName } from '../components/UserName'
import { compareDates, formatDate } from '../lib/dates'
import { useViewer } from '../user/viewer'

export function PostPage() {
  const postId = Number(useParams().postId)
  const { viewerId } = useViewer()
  const navigate = useNavigate()
  const post = useQuery({ queryKey: ['post', postId], queryFn: () => getPost(viewerId, postId) })
  const comments = useQuery({
    queryKey: ['comments', postId],
    queryFn: () => getComments(viewerId, postId),
    select: (list) => list.toSorted((a, b) => compareDates(a.createdAt, b.createdAt)),
  })

  if (post.error) return <ErrorMessage error={post.error} onRetry={() => void post.refetch()} />
  if (!post.data) return <Loading />

  const content = <h1 className="content">{post.data.content}</h1>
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
      </article>

      <h2>Comments</h2>
      {comments.error && <ErrorMessage error={comments.error} onRetry={() => void comments.refetch()} />}
      {comments.isPending && <Loading />}
      {comments.data?.length === 0 && <p className="status">No comments yet. Write the first one.</p>}
      <ul className="list">
        {comments.data?.map((comment) => (
          <li key={comment.id} className="comment">
            <span className="muted">
              <UserName userId={comment.authorId} /> · {formatDate(comment.createdAt)}
            </span>
            <p className="content">{comment.content}</p>
          </li>
        ))}
      </ul>
      <CommentForm postId={postId} />
    </>
  )
}
