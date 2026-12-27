import { Link, Outlet } from 'react-router'
import { useViewer } from '../user/viewer'
import { LogOutButton } from './LogOutButton'
import { NotificationsLink } from './NotificationsLink'

export function Layout() {
  const { viewerId } = useViewer()
  return (
    <>
      <header className="site-header">
        <nav>
          <Link to="/" className="brand">
            Bootcamp Social
          </Link>
          <Link to="/feed">Feed</Link>
          <Link to="/events">Events</Link>
          <NotificationsLink />
          <Link to={`/users/${viewerId}`}>My profile</Link>
        </nav>
        <LogOutButton />
      </header>
      <main>
        <Outlet />
      </main>
    </>
  )
}
