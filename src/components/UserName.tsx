import { Link } from 'react-router'
import { fullName, useUser } from '../user/useUser'

export function UserName({ userId }: { userId: string }) {
  const { data: user, isError } = useUser(userId)
  const name = user ? fullName(user) : isError ? 'Unknown user' : '…'
  return (
    <Link className="user-name" to={`/users/${userId}`}>
      {name}
    </Link>
  )
}
