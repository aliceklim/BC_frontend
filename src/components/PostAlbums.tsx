import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { getAlbums, getOwnAlbumIdsWithPost, setInAlbum } from '../api/client'
import { useViewer } from '../user/viewer'
import { ErrorMessage } from './Status'

/** Lets the author choose which albums have this post. */
export function PostAlbums({ postId }: { postId: number }) {
  const { viewerId } = useViewer()
  const queryClient = useQueryClient()
  const albums = useQuery({ queryKey: ['albums', 'author', viewerId], queryFn: () => getAlbums(viewerId) })
  const chosen = useQuery({
    queryKey: ['albums', 'with-post', postId],
    queryFn: () => getOwnAlbumIdsWithPost(postId),
  })
  const { mutate, isPending, error } = useMutation({
    mutationFn: ({ albumId, isIn }: { albumId: number; isIn: boolean }) => setInAlbum(albumId, postId, isIn),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['posts', 'album'] })
      // The boxes stay disabled until they are up to date
      return queryClient.invalidateQueries({ queryKey: ['albums'] })
    },
  })
  const failed = albums.error ? albums : chosen

  if (failed.error) return <ErrorMessage error={failed.error} onRetry={() => void failed.refetch()} />
  if (!albums.data || !chosen.data) return null
  if (albums.data.length === 0) {
    return (
      <p className="muted about">
        To collect posts in albums, create one on <Link to={`/users/${viewerId}/albums`}>your profile</Link>.
      </p>
    )
  }
  return (
    <div className="about">
      <fieldset disabled={isPending}>
        <legend>In your albums</legend>
        {albums.data.map(({ id, title }) => (
          <label key={id}>
            <input
              type="checkbox"
              checked={chosen.data.includes(id)}
              onChange={({ target }) => mutate({ albumId: id, isIn: target.checked })}
            />{' '}
            {title}
          </label>
        ))}
      </fieldset>
      {error && <ErrorMessage error={error} />}
    </div>
  )
}
