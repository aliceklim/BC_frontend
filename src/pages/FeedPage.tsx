import { useInfiniteQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { FEED_PAGE_SIZE, getFeed, type FeedPost } from '../api/client'
import { CommentLink } from '../components/CommentLink'
import { LikeButton } from '../components/LikeButton'
import { PostPictures } from '../components/PostPictures'
import { ErrorMessage, Loading } from '../components/Status'
import { UserName } from '../components/UserName'
import { formatDate } from '../lib/dates'
import { useCommentCounts } from '../user/useCommentCounts'
import { useLikes } from '../user/useLikes'
import { useViewer } from '../user/viewer'

export function FeedPage() {
  const { viewerId } = useViewer()
  const feed = useInfiniteQuery({
    queryKey: ['posts', 'feed', viewerId],
    queryFn: ({ pageParam }) => getFeed(pageParam),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (lastPage) => (lastPage.length < FEED_PAGE_SIZE ? undefined : lastPage.at(-1)?.id),
  })
  const posts = withoutRepeats(feed.data?.pages.flat() ?? [])
  const postIds = posts.flatMap((post) => post.id ?? [])
  const likes = useLikes('posts', postIds)
  const commentCountOf = useCommentCounts(postIds)

  return (
    <>
      <h1>Feed</h1>
      <p className="muted">Posts from people you follow.</p>
      {feed.isPending && <Loading />}
      {feed.isSuccess && posts.length === 0 && (
        <p className="status">Nothing here yet. Open someone's page from <Link to="/">People</Link> and follow them to see their posts.</p>
      )}
      <ul className="list">
        {posts.map((post) => (
          <li key={post.id} className="card">
            <span className="muted">
              {post.authorId && <UserName userId={post.authorId} />} · {formatDate(post.publishedAt)}
            </span>
            <p className="content">{post.content}</p>
            {post.pictureIds && post.pictureIds.length > 0 && (
              <Link to={`/posts/${post.id}`} aria-label={`Open post with pictures: ${post.content}`}>
                <PostPictures postId={post.id} ids={post.pictureIds} />
              </Link>
            )}
            <LikeButton kind="posts" text={post.content} likes={likes.likesOf(post.id)}>
              <CommentLink post={post} count={commentCountOf(post.id)} />
            </LikeButton>
          </li>
        ))}
      </ul>
      {likes.error && <ErrorMessage error={likes.error} onRetry={() => void likes.refetch()} />}
      {feed.error && (
        <ErrorMessage
          error={feed.error}
          onRetry={() => void (feed.isFetchNextPageError ? feed.fetchNextPage() : feed.refetch())}
        />
      )}
      {feed.hasNextPage && !feed.error && (
        <button
          type="button"
          className="secondary"
          disabled={feed.isFetching}
          onClick={() => void feed.fetchNextPage()}
        >
          {feed.isFetchingNextPage ? 'Loading…' : 'Show older posts'}
        </button>
      )}
    </>
  )
}

/** Pages can overlap when a post is published while the feed is open. */
function withoutRepeats(posts: FeedPost[]): FeedPost[] {
  return [...new Map(posts.map((post) => [post.id, post])).values()]
}
