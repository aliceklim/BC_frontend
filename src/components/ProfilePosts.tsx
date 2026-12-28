import { useQuery } from '@tanstack/react-query'
import { getPublishedPosts } from '../api/client'
import { DraftList } from './DraftList'
import { PostForm } from './PostForm'
import { PostList } from './PostList'
import { ErrorMessage, Loading } from './Status'

export function ProfilePosts({ userId, isOwn }: { userId: string; isOwn: boolean }) {
  const posts = useQuery({
    queryKey: ['posts', 'author', userId],
    queryFn: () => getPublishedPosts(userId),
  })

  return (
    <>
      {isOwn && (
        <>
          <PostForm />
          <DraftList />
        </>
      )}
      <h2 className={isOwn ? undefined : 'visually-hidden'}>Posts</h2>
      {posts.error && <ErrorMessage error={posts.error} onRetry={() => void posts.refetch()} />}
      {posts.isPending && <Loading />}
      {posts.data?.length === 0 && <p className="status">No posts yet.</p>}
      {posts.data && <PostList posts={posts.data} />}
    </>
  )
}
