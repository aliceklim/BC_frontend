import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { Route, Routes, useNavigate } from 'react-router'
import { ApiError, getMe, type Me } from './api/client'
import { Layout } from './components/Layout'
import { LogOutButton } from './components/LogOutButton'
import { ErrorMessage, Loading } from './components/Status'
import { AlbumPage } from './pages/AlbumPage'
import { EventPage } from './pages/EventPage'
import { EventsPage } from './pages/EventsPage'
import { FeedPage } from './pages/FeedPage'
import { NewEventPage } from './pages/NewEventPage'
import { NotificationsPage } from './pages/NotificationsPage'
import { PeoplePage } from './pages/PeoplePage'
import { PostPage } from './pages/PostPage'
import { StartPage } from './pages/StartPage'
import { UserPage } from './pages/UserPage'
import { WelcomePage } from './pages/WelcomePage'
import { takeReturnPath } from './user/login'
import { useUser } from './user/useUser'
import { ViewerContext } from './user/viewer'

export function App() {
  const me = useQuery({ queryKey: ['me'], queryFn: getMe, staleTime: Infinity })

  if (me.data) {
    return (
      <ViewerContext value={{ viewerId: me.data.id }}>
        <LoggedInApp me={me.data} />
      </ViewerContext>
    )
  }
  if (me.data === null) return <StartPage />
  return <main>{me.error ? <ErrorMessage error={me.error} onRetry={() => void me.refetch()} /> : <Loading />}</main>
}

function LoggedInApp({ me }: { me: Me }) {
  const navigate = useNavigate()
  const profile = useUser(me.id)

  useEffect(() => {
    const path = takeReturnPath()
    if (path) void navigate(path, { replace: true })
  }, [navigate])

  if (!profile.data) {
    // Keycloak knows this user, but they have not filled in their profile yet
    if (profile.error instanceof ApiError && profile.error.status === 404) return <WelcomePage me={me} />
    return (
      <main>
        {profile.error ? (
          <>
            <ErrorMessage error={profile.error} onRetry={() => void profile.refetch()} />
            <LogOutButton />
          </>
        ) : (
          <Loading />
        )}
      </main>
    )
  }
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<PeoplePage />} />
        <Route path="feed" element={<FeedPage />} />
        <Route path="events" element={<EventsPage />} />
        <Route path="events/new" element={<NewEventPage />} />
        <Route path="events/:eventId" element={<EventPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="users/:userId/:tab?" element={<UserPage />} />
        <Route path="albums/:albumId" element={<AlbumPage />} />
        <Route path="posts/:postId" element={<PostPage />} />
        <Route path="*" element={<h1>Page not found</h1>} />
      </Route>
    </Routes>
  )
}
