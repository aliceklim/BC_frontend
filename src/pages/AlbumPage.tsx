import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { deleteAlbum, getAlbum, getAlbumPosts, type Album, type Post } from '../api/client'
import { AlbumForm } from '../components/AlbumForm'
import { AlbumPostChoice } from '../components/AlbumPostChoice'
import { LikeButton } from '../components/LikeButton'
import { DeleteQuestion } from '../components/OwnTextActions'
import { PostList } from '../components/PostList'
import { ErrorMessage, Loading } from '../components/Status'
import { UserName } from '../components/UserName'
import { VISIBILITIES } from '../lib/albums'
import { useLikes } from '../user/useLikes'
import { useViewer } from '../user/viewer'

export function AlbumPage() {
  const albumId = Number(useParams().albumId)
  const { viewerId } = useViewer()
  const album = useQuery({ queryKey: ['albums', 'one', albumId], queryFn: () => getAlbum(albumId) })
  const posts = useQuery({ queryKey: ['posts', 'album', albumId], queryFn: () => getAlbumPosts(albumId) })
  const likes = useLikes('albums', [albumId])

  if (album.error) return <ErrorMessage error={album.error} onRetry={() => void album.refetch()} />
  if (!album.data) return <Loading />

  const isOwn = album.data.authorId === viewerId
  return (
    <>
      <Link to={`/users/${album.data.authorId}/albums`}>← All albums</Link>
      <article className="post">
        <h1 className="content">{album.data.title}</h1>
        <p className="muted">
          <UserName userId={album.data.authorId} />
          {isOwn && ` · Who can see it: ${VISIBILITIES[album.data.visibility]}`}
        </p>
        {album.data.description && <p className="content about">{album.data.description}</p>}
        {isOwn && <OwnAlbumActions key={albumId} album={album.data} />}
        <LikeButton key={`like-${albumId}`} kind="albums" text={album.data.title} likes={likes.likesOf(albumId)} />
      </article>
      {likes.error && <ErrorMessage error={likes.error} onRetry={() => void likes.refetch()} />}

      <h2>Posts</h2>
      {posts.error && <ErrorMessage error={posts.error} onRetry={() => void posts.refetch()} />}
      {posts.isPending && <Loading />}
      {posts.data && <AlbumPosts key={`posts-${albumId}`} albumId={albumId} posts={posts.data} isOwn={isOwn} />}
    </>
  )
}

function AlbumPosts({ albumId, posts, isOwn }: { albumId: number; posts: Post[]; isOwn: boolean }) {
  const [isChoosing, setIsChoosing] = useState(false)

  if (isChoosing) return <AlbumPostChoice albumId={albumId} chosen={posts} onClose={() => setIsChoosing(false)} />
  return (
    <>
      {posts.length === 0 && <p className="status">No posts yet.</p>}
      <PostList posts={posts} />
      {isOwn && (
        <button type="button" className={posts.length > 0 ? 'secondary' : undefined} onClick={() => setIsChoosing(true)}>
          {posts.length > 0 ? 'Add or remove posts' : 'Add posts'}
        </button>
      )}
    </>
  )
}

function OwnAlbumActions({ album }: { album: Album }) {
  const { viewerId } = useViewer()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [mode, setMode] = useState<'view' | 'edit' | 'delete'>('view')
  const backToView = () => setMode('view')

  if (mode === 'edit') return <AlbumForm old={album} onClose={backToView} />
  if (mode === 'delete') {
    return (
      <DeleteQuestion
        kind="album"
        note="Your posts stay."
        onDelete={async () => {
          await deleteAlbum(album.id)
          void navigate(`/users/${viewerId}/albums`, { replace: true })
          await queryClient.invalidateQueries({ queryKey: ['albums', 'author', viewerId] })
        }}
        onClose={backToView}
      />
    )
  }
  return (
    <div className="actions">
      <button type="button" className="secondary" onClick={() => setMode('edit')}>
        Edit
      </button>
      <button type="button" className="secondary" onClick={() => setMode('delete')}>
        Delete
      </button>
    </div>
  )
}
