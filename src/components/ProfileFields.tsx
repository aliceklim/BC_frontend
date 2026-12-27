import { MAX_EXPERIENCE, type ProfileValues } from '../lib/profile'
import { Field } from './Field'

type Props = { values: ProfileValues; onChange: (values: ProfileValues) => void }

export function ProfileFields({ values, onChange }: Props) {
  const field = (name: keyof ProfileValues) => ({
    id: `profile-${name}`,
    value: values[name],
    onChange: (event: { target: { value: string } }) => onChange({ ...values, [name]: event.target.value }),
  })
  return (
    <>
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
    </>
  )
}
