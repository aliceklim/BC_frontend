import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { getPublishedPosts, type Post } from '../api/client'
import { formatDate } from '../lib/dates'
import { useInAlbum } from '../lib/useInAlbum'
import { useViewer } from '../user/viewer'
import { ErrorMessage, Loading } from './Status'

type Props = { albumId: number; chosen: Post[]; onClose: () => void }

/** Lets the author tick which of their posts are in the album. Every tick is saved at once. */
export function AlbumPostChoice({ albumId, chosen, onClose }: Props) {
  const { viewerId } = useViewer()
  const posts = useQuery({
    queryKey: ['posts', 'author', viewerId],
    queryFn: () => getPublishedPosts(viewerId),
  })
  const { mutate, isPending, error } = useInAlbum()

  return (
    <>
      {posts.isPending && <Loading />}
      {posts.error && <ErrorMessage error={posts.error} onRetry={() => void posts.refetch()} />}
      {posts.data?.length === 0 && (
        <p className="status">
          You have no published posts yet. <Link to={`/users/${viewerId}`}>Write your first one</Link>
        </p>
      )}
      {posts.data && posts.data.length > 0 && <p className="muted">Tick the posts that should be in this album.</p>}
      <ul className="list" aria-label="Your posts">
        {posts.data?.map(({ id, content, publishedAt }) => (
          <li key={id}>
            <label className="card choice">
              <input
                type="checkbox"
                aria-label={content}
                checked={chosen.some((post) => post.id === id)}
                disabled={isPending}
                onChange={({ target }) => mutate({ albumId, postId: id, isIn: target.checked })}
              />
              <span>
                <span className="content">{content}</span>
                <br />
                <span className="muted">{formatDate(publishedAt)}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      {error && <ErrorMessage error={error} />}
      <button type="button" onClick={onClose}>
        Done
      </button>
    </>
  )
}
