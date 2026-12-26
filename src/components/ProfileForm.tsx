import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { updateProfile, type User } from '../api/client'
import { useViewer } from '../user/viewer'
import { ErrorMessage } from './Status'

/** The backend accepts experience from 0 to 5. */
export const MAX_EXPERIENCE = 5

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
    mutationFn: () =>
      updateProfile(viewerId, {
        name: values.name.trim(),
        surname: values.surname.trim(),
        aboutMe: values.aboutMe.trim(),
        city: values.city.trim(),
        experience: values.experience === '' ? undefined : Number(values.experience),
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(['user', viewerId], updated)
      onClose()
    },
  })

  const field = (name: keyof typeof values) => ({
    id: `profile-${name}`,
    value: values[name],
    onChange: (event: { target: { value: string } }) => setValues({ ...values, [name]: event.target.value }),
  })
  const isComplete = Boolean(values.name.trim() && values.surname.trim() && values.city.trim())

  return (
    <form
      className="profile-form"
      onSubmit={(event) => {
        event.preventDefault()
        if (isComplete && !isPending) mutate()
      }}
    >
      <h1>Edit profile</h1>
      <Field label="First name" id="profile-name">
        <input {...field('name')} required maxLength={64} autoComplete="given-name" />
      </Field>
      <Field label="Last name" id="profile-surname">
        <input {...field('surname')} required maxLength={64} autoComplete="family-name" />
      </Field>
      <Field label="City" id="profile-city">
        <input {...field('city')} required maxLength={32} autoComplete="address-level2" />
      </Field>
      <Field label={`Experience (0 to ${MAX_EXPERIENCE})`} id="profile-experience">
        <input {...field('experience')} type="number" min={0} max={MAX_EXPERIENCE} step={1} />
      </Field>
      <Field label="About me" id="profile-aboutMe">
        <textarea {...field('aboutMe')} rows={4} maxLength={500} />
      </Field>
      {error && <ErrorMessage error={error} />}
      <div className="actions">
        <button type="submit" disabled={!isComplete || isPending}>
          {isPending ? 'Saving…' : 'Save profile'}
        </button>
        <button type="button" className="secondary" disabled={isPending} onClick={onClose}>
          Cancel
        </button>
      </div>
    </form>
  )
}

function Field({ label, id, children }: { label: string; id: string; children: ReactNode }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
    </div>
  )
}
