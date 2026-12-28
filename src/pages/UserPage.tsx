import { useQuery } from '@tanstack/react-query'
import { useParams } from 'react-router'
import { getPublishedPosts } from '../api/client'
import { Albums } from '../components/Albums'
import { DraftList } from '../components/DraftList'
import { PostForm } from '../components/PostForm'
import { PostList } from '../components/PostList'
import { Profile } from '../components/Profile'
import { ErrorMessage, Loading } from '../components/Status'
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

      <Albums key={`albums-${userId}`} userId={userId} isOwn={userId === viewerId} />

      <h2>Posts</h2>
      {posts.error && <ErrorMessage error={posts.error} onRetry={() => void posts.refetch()} />}
      {posts.isPending && <Loading />}
      {posts.data?.length === 0 && <p className="status">No posts yet.</p>}
      {posts.data && <PostList posts={posts.data} />}
    </>
  )
}
