import { Link } from 'react-router'
import { ErrorMessage, Loading } from '../components/Status'
import { fullName, useUser } from '../user/useUser'

function PersonCard({ userId }: { userId: string }) {
  const { data: user, error, refetch } = useUser(userId)
  if (error) return <ErrorMessage error={error} onRetry={() => void refetch()} />
  if (!user) return <Loading />
  return (
    <Link className="card person" to={`/users/${userId}`}>
      <strong>{fullName(user)}</strong>
      <span>{user.aboutMe}</span>
      <span className="muted">{[user.city, user.country?.title].filter(Boolean).join(', ')}</span>
    </Link>
  )
}

export function PeoplePage({ userIds }: { userIds: string[] }) {
  return (
    <>
      <h1>People</h1>
      <p className="muted">Choose someone to see their posts.</p>
      <ul className="list">
        {userIds.map((id) => (
          <li key={id}>
            <PersonCard userId={id} />
          </li>
        ))}
      </ul>
    </>
  )
}
