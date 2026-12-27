import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { updateProfile, type User } from '../api/client'
import { isComplete, toProfile } from '../lib/profile'
import { useViewer } from '../user/viewer'
import { ProfileFields } from './ProfileFields'
import { ErrorMessage } from './Status'

export function ProfileForm({ user, onClose }: { user: User; onClose: () => void }) {
  const { viewerId } = useViewer()
  const queryClient = useQueryClient()
  const [values, setValues] = useState({
    name: user.name ?? '',
    surname: user.surname ?? '',
    aboutMe: user.aboutMe ?? '',
    city: user.city ?? '',
    experience: user.experience?.toString() ?? '',
  })
  const { mutate, isPending, error } = useMutation({
    mutationFn: () => updateProfile(toProfile(values)),
    onSuccess: (updated) => {
      queryClient.setQueryData(['user', viewerId], updated)
      onClose()
    },
  })

  return (
    <form
      className="fields-form"
      onSubmit={(event) => {
        event.preventDefault()
        if (isComplete(values) && !isPending) mutate()
      }}
    >
      <h1>Edit profile</h1>
      <ProfileFields values={values} onChange={setValues} />
      {error && <ErrorMessage error={error} />}
      <div className="actions">
        <button type="submit" disabled={!isComplete(values) || isPending}>
          {isPending ? 'Saving…' : 'Save profile'}
        </button>
        <button type="button" className="secondary" disabled={isPending} onClick={onClose}>
          Cancel
        </button>
      </div>
    </form>
  )
}
