import { Route, Routes } from 'react-router'
import { Layout } from './components/Layout'
import { EventPage } from './pages/EventPage'
import { EventsPage } from './pages/EventsPage'
import { FeedPage } from './pages/FeedPage'
import { NewEventPage } from './pages/NewEventPage'
import { PeoplePage } from './pages/PeoplePage'
import { PostPage } from './pages/PostPage'
import { UserPage } from './pages/UserPage'
import { ViewerProvider } from './user/ViewerProvider'

export function App({ userIds }: { userIds: string[] }) {
  if (userIds.length === 0) {
    return (
      <main>
        <h1>No users set up</h1>
        <p>
          Copy <code>.env.example</code> to <code>.env.local</code>, add at least one user ID, and restart the app.
        </p>
      </main>
    )
  }
  return (
    <ViewerProvider userIds={userIds}>
      <Routes>
        <Route element={<Layout userIds={userIds} />}>
          <Route index element={<PeoplePage userIds={userIds} />} />
          <Route path="feed" element={<FeedPage />} />
          <Route path="events" element={<EventsPage />} />
          <Route path="events/new" element={<NewEventPage />} />
          <Route path="events/:eventId" element={<EventPage />} />
          <Route path="users/:userId" element={<UserPage />} />
          <Route path="posts/:postId" element={<PostPage />} />
          <Route path="*" element={<h1>Page not found</h1>} />
        </Route>
      </Routes>
    </ViewerProvider>
  )
}
