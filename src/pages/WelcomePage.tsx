import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { createProfile, getCountries, type Me } from '../api/client'
import { Field } from '../components/Field'
import { LogOutButton } from '../components/LogOutButton'
import { ProfileFields } from '../components/ProfileFields'
import { ErrorMessage } from '../components/Status'
import { isComplete, toProfile } from '../lib/profile'

/** The first page after signing up: asks for the profile details that Keycloak doesn't have. */
export function WelcomePage({ me }: { me: Me }) {
  const queryClient = useQueryClient()
  const countries = useQuery({ queryKey: ['countries'], queryFn: getCountries, staleTime: Infinity })
  const [countryId, setCountryId] = useState('')
  const [values, setValues] = useState({
    name: me.firstName ?? '',
    surname: me.lastName ?? '',
    aboutMe: '',
    city: '',
    experience: '',
  })
  const { mutate, isPending, error } = useMutation({
    mutationFn: () => createProfile({ ...toProfile(values), countryId }),
    onSuccess: (created) => queryClient.setQueryData(['user', me.id], created),
  })
  const canSave = isComplete(values) && countryId !== '' && !isPending

  return (
    <main>
      <form
        className="fields-form"
        onSubmit={(event) => {
          event.preventDefault()
          if (canSave) mutate()
        }}
      >
        <h1>Welcome! Create your profile</h1>
        <p className="muted">You are logged in as {me.email}. Other people can see what you enter here.</p>
        <ProfileFields values={values} onChange={setValues} />
        <Field label="Country" id="profile-country">
          <select
            id="profile-country"
            required
            autoComplete="country-name"
            value={countryId}
            onChange={(event) => setCountryId(event.target.value)}
          >
            <option value="">Choose a country</option>
            {countries.data?.map((country) => (
              <option key={country.id} value={country.id}>
                {country.title}
              </option>
            ))}
          </select>
        </Field>
        {countries.error && <ErrorMessage error={countries.error} onRetry={() => void countries.refetch()} />}
        {error && <ErrorMessage error={error} />}
        <div className="actions">
          <button type="submit" disabled={!canSave}>
            {isPending ? 'Saving…' : 'Create profile'}
          </button>
          <LogOutButton />
        </div>
      </form>
    </main>
  )
}
