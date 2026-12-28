import { Link } from 'react-router'
import type { FeedPost } from '../api/client'
import { plural } from '../lib/plural'

type Props = { post: FeedPost; /** Missing while it is loading or when that failed. */ count?: number }

/** Opens the post with the cursor in the comment field. */
export function CommentLink({ post, count }: Props) {
  const label = `Comment on post: ${post.content}`
  return (
    <Link
      className="comment-link"
      to={`/posts/${post.id}#comment`}
      aria-label={count === undefined ? label : `${label}, ${plural(count, 'comment')}`}
    >
      <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
        <path d="M3 2.5h10A1.5 1.5 0 0 1 14.5 4v6a1.5 1.5 0 0 1-1.5 1.5H8L4.5 14.5v-3H3A1.5 1.5 0 0 1 1.5 10V4A1.5 1.5 0 0 1 3 2.5Z" strokeLinejoin="round" />
      </svg>
      {count}
    </Link>
  )
}
