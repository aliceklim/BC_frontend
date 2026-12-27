import { useMutation } from '@tanstack/react-query'
import { logOut } from '../api/client'
import { openPage } from '../lib/navigation'

export function LogOutButton() {
  const { mutate, isPending, error } = useMutation({ mutationFn: logOut, onSuccess: openPage })
  return (
    <>
      {error && <span role="alert">Could not log out.</span>}
      <button type="button" className="secondary" disabled={isPending} onClick={() => mutate()}>
        Log out
      </button>
    </>
  )
}
