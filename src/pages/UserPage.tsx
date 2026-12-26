import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { getPublishedPosts } from '../api/client'
import { DraftList } from '../components/DraftList'
import { FollowButton } from '../components/FollowButton'
import { PostForm } from '../components/PostForm'
import { ErrorMessage, Loading } from '../components/Status'
import { formatDate } from '../lib/dates'
import { fullName, useUser } from '../user/useUser'
import { useViewer } from '../user/viewer'

export function UserPage() {
  const { userId = '' } = useParams()
  const { viewerId } = useViewer()
  const user = useUser(userId)
  const posts = useQuery({
    queryKey: ['posts', 'author', userId],
    queryFn: () => getPublishedPosts(viewerId, userId),
  })

  if (user.error) return <ErrorMessage error={user.error} onRetry={() => void user.refetch()} />
  if (!user.data) return <Loading />

  const place = [user.data.city, user.data.country?.title].filter(Boolean).join(', ')
  return (
    <>
      <h1>{fullName(user.data)}</h1>
      <p className="muted">{[user.data.aboutMe, place].filter(Boolean).join(' · ')}</p>
      <p className="muted">
        {plural(user.data.followerIds?.length ?? 0, 'follower')} · {user.data.followeeIds?.length ?? 0} following
      </p>
      {userId !== viewerId && <FollowButton key={`${viewerId}-${userId}`} user={{ ...user.data, id: userId }} />}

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
                {formatDate(post.publishedAt)} · {plural(post.commentsId?.length ?? 0, 'comment')}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`
}
