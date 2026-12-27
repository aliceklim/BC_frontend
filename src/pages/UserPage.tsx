import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { getPublishedPosts } from '../api/client'
import { DraftList } from '../components/DraftList'
import { PostForm } from '../components/PostForm'
import { Profile } from '../components/Profile'
import { ErrorMessage, Loading } from '../components/Status'
import { formatDate } from '../lib/dates'
import { plural } from '../lib/plural'
import { useUser } from '../user/useUser'
import { useViewer } from '../user/viewer'

export function UserPage() {
  const { userId = '' } = useParams()
  const { viewerId } = useViewer()
  const user = useUser(userId)
  const posts = useQuery({
    queryKey: ['posts', 'author', userId],
    queryFn: () => getPublishedPosts(userId),
  })

  if (user.error) return <ErrorMessage error={user.error} onRetry={() => void user.refetch()} />
  if (!user.data) return <Loading />

  return (
    <>
      <Profile key={`${viewerId}-${userId}`} user={{ ...user.data, id: userId }} />

      {userId === viewerId && (
        // The key clears unsent text and old messages when the acting user changes
        <div key={viewerId}>
          <PostForm />
          <DraftList />
        </div>
      )}

      <h2>Posts</h2>
      {posts.error && <ErrorMessage error={posts.error} onRetry={() => void posts.refetch()} />}
      {posts.isPending && <Loading />}
      {posts.data?.length === 0 && <p className="status">No posts yet.</p>}
      <ul className="list">
        {posts.data?.map((post) => (
          <li key={post.id}>
            <Link className="card" to={`/posts/${post.id}`}>
              <p className="content">{post.content}</p>
              <span className="muted">
                {formatDate(post.publishedAt)} · {plural(post.likesId?.length ?? 0, 'like')} ·{' '}
                {plural(post.commentsId?.length ?? 0, 'comment')}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
