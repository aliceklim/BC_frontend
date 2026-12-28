import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { getAlbums } from '../api/client'
import { VISIBILITIES } from '../lib/albums'
import { plural } from '../lib/plural'
import { AlbumForm } from './AlbumForm'
import { ErrorMessage, Loading } from './Status'

/** The albums of this person that the logged-in user may see. */
export function Albums({ userId, isOwn }: { userId: string; isOwn: boolean }) {
  const [isCreating, setIsCreating] = useState(false)
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ['albums', 'author', userId],
    queryFn: () => getAlbums(userId),
  })

  return (
    <>
      <h2>Albums</h2>
      {isPending && <Loading />}
      {error && <ErrorMessage error={error} onRetry={() => void refetch()} />}
      {data?.length === 0 && <p className="status">No albums yet.</p>}
      <ul className="list" aria-label="Albums">
        {data?.map((album) => (
          <li key={album.id}>
            <Link className="card" to={`/albums/${album.id}`}>
              <strong className="content">{album.title}</strong>
              <span className="muted">
                {plural(album.postCount, 'post')}
                {isOwn && ` · ${VISIBILITIES[album.visibility]}`}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {isOwn &&
        (isCreating ? (
          <AlbumForm onClose={() => setIsCreating(false)} />
        ) : (
          <button type="button" className="secondary" onClick={() => setIsCreating(true)}>
            Create album
          </button>
        ))}
    </>
  )
}
