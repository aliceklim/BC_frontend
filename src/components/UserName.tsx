import { Link } from 'react-router'
import { fullName, useUser } from '../user/useUser'
import { Avatar } from './Avatar'

export function UserName({ userId }: { userId: string }) {
  const { data: user, isError } = useUser(userId)
  const name = user ? fullName(user) : isError ? 'Unknown user' : '…'
  return (
    <Link className="user-name" to={`/users/${userId}`}>
      <Avatar user={user} />
      <span>{name}</span>
    </Link>
  )
}
