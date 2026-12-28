import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { deleteOwnPicture, saveOwnPicture, type User } from '../api/client'
import { PICTURE_TYPES, pictureProblem } from '../lib/pictures'
import { DeleteQuestion } from './OwnTextActions'
import { ErrorMessage } from './Status'

/** Lets users upload, change and remove their own picture. */
export function PictureForm({ user }: { user: User & { id: string } }) {
  const queryClient = useQueryClient()
  const input = useRef<HTMLInputElement>(null)
  const [isRemoving, setIsRemoving] = useState(false)
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['user', user.id] }),
      queryClient.invalidateQueries({ queryKey: ['people'] }),
    ])
  const { mutate, isPending, error } = useMutation({
    mutationFn: async (file: File) => {
      const problem = pictureProblem(file)
      if (problem) throw new Error(problem)
      await saveOwnPicture(file)
    },
    onSuccess: refresh,
  })

  if (isRemoving) {
    return (
      <DeleteQuestion
        kind="picture"
        onDelete={async () => {
          await deleteOwnPicture()
          await refresh()
          setIsRemoving(false)
        }}
        onClose={() => setIsRemoving(false)}
      />
    )
  }
  return (
    <div>
      <input
        ref={input}
        type="file"
        hidden
        aria-label="Picture file"
        accept={PICTURE_TYPES.join(',')}
        onChange={({ target }) => {
          const file = target.files?.[0]
          // Otherwise choosing the same file again would do nothing
          target.value = ''
          if (file) mutate(file)
        }}
      />
      <div className="actions">
        <button type="button" className="secondary" disabled={isPending} onClick={() => input.current?.click()}>
          {isPending ? 'Uploading…' : user.pictureId ? 'Change picture' : 'Upload picture'}
        </button>
        {user.pictureId && (
          <button type="button" className="secondary" disabled={isPending} onClick={() => setIsRemoving(true)}>
            Remove picture
          </button>
        )}
      </div>
      <p className="muted">JPG or PNG, up to 5 MB</p>
      {error && <ErrorMessage error={error} />}
    </div>
  )
}
