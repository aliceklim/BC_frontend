import { useCallback, useRef, useState } from 'react'
import { postPictureAddress } from '../api/client'
import { MAX_POST_PICTURES, PICTURE_TYPES, pictureProblem } from '../lib/pictures'
import { ErrorMessage } from './Status'

type Props = {
  /** Pictures that the post has already. */
  saved?: { postId: number; ids: string[]; onRemove: (id: string) => void }
  /** Pictures that are not uploaded yet. */
  files: File[]
  onChange: (files: File[]) => void
  disabled: boolean
}

/** Lets authors choose the pictures of a post. Nothing is uploaded here. */
export function PictureChoice({ saved, files, onChange, disabled }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [problem, setProblem] = useState<string>()
  const savedIds = saved?.ids ?? []
  const room = MAX_POST_PICTURES - savedIds.length - files.length

  const add = (chosen: File[]) => {
    const good = chosen.filter((file) => !pictureProblem(file))
    setProblem(
      chosen.map(pictureProblem).find(Boolean) ??
        (good.length > room ? `A post can have at most ${MAX_POST_PICTURES} pictures.` : undefined),
    )
    if (good.length > 0 && room > 0) onChange([...files, ...good.slice(0, room)])
  }
  const removeButton = (place: number, onRemove: () => void) => (
    <button
      type="button"
      className="secondary"
      aria-label={`Remove picture ${place}`}
      disabled={disabled}
      onClick={() => {
        setProblem(undefined)
        onRemove()
      }}
    >
      Remove
    </button>
  )

  return (
    <div className="picture-choice">
      {savedIds.length + files.length > 0 && (
        <ul aria-label="Chosen pictures">
          {saved?.ids.map((id, index) => (
            <li key={id}>
              <img src={postPictureAddress(saved.postId, id, 'SMALL')} alt={`Picture ${index + 1}`} />
              {removeButton(index + 1, () => saved.onRemove(id))}
            </li>
          ))}
          {files.map((file, index) => (
            <li key={index}>
              <Preview file={file} />
              {removeButton(savedIds.length + index + 1, () => onChange(files.filter((_, other) => other !== index)))}
            </li>
          ))}
        </ul>
      )}
      <input
        ref={input}
        type="file"
        multiple
        hidden
        aria-label="Picture files"
        accept={PICTURE_TYPES.join(',')}
        onChange={({ target }) => {
          const chosen = Array.from(target.files ?? [])
          // Otherwise choosing the same file again would do nothing
          target.value = ''
          add(chosen)
        }}
      />
      <button
        type="button"
        className="secondary"
        disabled={disabled || room <= 0}
        onClick={() => input.current?.click()}
      >
        Add pictures
      </button>
      <p className="muted">Up to {MAX_POST_PICTURES} pictures, JPG or PNG, 5 MB each</p>
      {problem && <ErrorMessage error={new Error(problem)} />}
    </div>
  )
}

function Preview({ file }: { file: File }) {
  const show = useCallback(
    (image: HTMLImageElement) => {
      const address = URL.createObjectURL(file)
      image.src = address
      return () => URL.revokeObjectURL(address)
    },
    [file],
  )
  return <img ref={show} alt={file.name} />
}
