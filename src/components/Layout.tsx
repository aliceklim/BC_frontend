import { Link, Outlet } from 'react-router'
import { fullName, useUser } from '../user/useUser'
import { useViewer } from '../user/viewer'

function UserOption({ userId }: { userId: string }) {
  const { data: user } = useUser(userId)
  return <option value={userId}>{user ? fullName(user) : userId.slice(0, 8)}</option>
}

export function Layout({ userIds }: { userIds: string[] }) {
  const { viewerId, setViewerId } = useViewer()
  return (
    <>
      <header className="site-header">
        <nav>
          <Link to="/" className="brand">
            Bootcamp Social
          </Link>
          <Link to="/feed">Feed</Link>
          <Link to="/events">Events</Link>
          <Link to={`/users/${viewerId}`}>My profile</Link>
        </nav>
        <label>
          Acting as
          <select value={viewerId} onChange={(event) => setViewerId(event.target.value)}>
            {userIds.map((id) => (
              <UserOption key={id} userId={id} />
            ))}
          </select>
        </label>
      </header>
      <main>
        <Outlet />
      </main>
    </>
  )
}
