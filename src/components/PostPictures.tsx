import { useCallback, useState } from 'react'
import { postPictureAddress } from '../api/client'

type Props = { postId?: number; ids?: string[] }

const name = (index: number, ids: string[]) => (ids.length > 1 ? `Picture ${index + 1} of ${ids.length}` : 'Picture')

/** The pictures of a post in a grid. */
export function PostPictures({ postId, ids = [] }: Props) {
  if (postId === undefined || ids.length === 0) return null
  return (
    <span className="pictures">
      {ids.map((id, index) => (
        <img key={id} src={postPictureAddress(postId, id, 'SMALL')} alt={name(index, ids)} loading="lazy" />
      ))}
    </span>
  )
}

/** Like PostPictures, but each picture opens in full size. */
export function PostGallery({ postId, ids = [] }: Props) {
  const [open, setOpen] = useState<number>()
  if (postId === undefined || ids.length === 0) return null
  return (
    <>
      <div className="pictures">
        {ids.map((id, index) => (
          <button key={id} type="button" aria-label={`Open ${name(index, ids).toLowerCase()}`} onClick={() => setOpen(index)}>
            <img src={postPictureAddress(postId, id, 'SMALL')} alt="" />
          </button>
        ))}
      </div>
      {open !== undefined && open < ids.length && (
        <FullPicture postId={postId} ids={ids} index={open} onMove={setOpen} onClose={() => setOpen(undefined)} />
      )}
    </>
  )
}

type FullPictureProps = {
  postId: number
  ids: string[]
  index: number
  onMove: (index: number) => void
  onClose: () => void
}

function FullPicture({ postId, ids, index, onMove, onClose }: FullPictureProps) {
  const show = useCallback((dialog: HTMLDialogElement | null) => dialog?.showModal(), [])
  const move = (step: number) => onMove((index + step + ids.length) % ids.length)

  return (
    <dialog
      ref={show}
      className="full-picture"
      aria-label={name(index, ids)}
      onClose={onClose}
      // A click next to the picture closes it too
      onClick={({ target, currentTarget }) => target === currentTarget && onClose()}
      onKeyDown={({ key }) => {
        if (key === 'ArrowLeft') move(-1)
        if (key === 'ArrowRight') move(1)
      }}
    >
      {/* The key makes the old picture disappear while the next one is loading */}
      <img key={ids[index]} src={postPictureAddress(postId, ids[index], 'LARGE')} alt={name(index, ids)} />
      <div className="actions">
        {ids.length > 1 && (
          <>
            <button type="button" className="secondary" onClick={() => move(-1)}>
              Previous
            </button>
            <button type="button" className="secondary" onClick={() => move(1)}>
              Next
            </button>
          </>
        )}
        <button type="button" onClick={onClose}>
          Close
        </button>
      </div>
    </dialog>
  )
}
