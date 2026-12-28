import { Link } from 'react-router'
import type { Post } from '../api/client'
import { formatDate } from '../lib/dates'
import { plural } from '../lib/plural'
import { HiddenNote } from './HiddenNote'
import { PostPictures } from './PostPictures'

/** Short cards that open the posts. */
export function PostList({ posts }: { posts: Post[] }) {
  return (
    <ul className="list" aria-label="Posts">
      {posts.map((post) => (
        <li key={post.id}>
          <Link className="card" to={`/posts/${post.id}`}>
            <p className="content">{post.content}</p>
            <PostPictures postId={post.id} ids={post.pictureIds} />
            {post.hidden && <HiddenNote kind="post" />}
            <span className="muted">
              {formatDate(post.publishedAt)} · {plural(post.likesId?.length ?? 0, 'like')} ·{' '}
              {plural(post.commentsId?.length ?? 0, 'comment')}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
