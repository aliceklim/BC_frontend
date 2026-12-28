import { QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, expect, it, vi } from 'vitest'
import { App } from './App'
import { openPage } from './lib/navigation'
import { createQueryClient } from './lib/queryClient'

vi.mock('./lib/navigation')

const ALICE = '00000000-0000-0000-0000-000000000001'
const BOB = '00000000-0000-0000-0000-000000000002'
const NINA = '00000000-0000-0000-0000-000000000003'
const initialUsers: Record<string, object> = {
  [ALICE]: { id: ALICE, name: 'Alice', surname: 'Klim', city: 'Rome', experience: 5, email: 'alice@example.com' },
  [BOB]: {
    id: BOB,
    name: 'Bob',
    surname: 'Smith',
    email: 'bob@example.com',
    skills: [{ id: 's1', title: 'Java' }],
    goals: [{ id: 'g1', title: 'Learn Kafka', status: 'ACTIVE' }],
  },
}
let users: typeof initialUsers
type Item = { id: string; title: string; status?: string }
const post = { id: 7, content: 'Hello world', authorId: ALICE, publishedAt: [2026, 12, 26, 21, 24], commentsId: [], published: true }

const event = {
  id: 'e1',
  title: 'Java meetup',
  startDate: '2099-01-10T18:00:00',
  endDate: '2099-01-10T20:00:00',
  userId: ALICE,
  description: 'Bring a laptop',
  eventType: 'MEETING',
  location: 'Rome',
  maxAttendees: 1,
  eventStatus: 'PLANNED',
}

let comments: object[]
let requests: { method: string; url: URL; csrf: string | null; body: unknown }[]
/** Who is logged in at the gateway. */
let session: { id: string; email: string; firstName: string; lastName: string } | null
let followers: Record<string, string[]>
type Recommendation = { id: string; authorId: string; content: string; confirmedSkillIds: string[]; createdAt: string }
/** By the ID of the person they are about. */
let recommendations: Record<string, Recommendation[]>
type MentorshipRequest = { id: string; requesterId: string; receiverId: string; message: string; status: string; createdAt: string; declineReason: string | null; askAgainAt: string | null }
let mentorshipRequests: MentorshipRequest[]
let recommendationRequests: (MentorshipRequest & { skillIds: string[] })[]
let mentorships: { mentorId: string; menteeId: string }[]
let mentorshipError: string | null
type EarnedBadge = { badge: string; title: string; description: string; earnedAt: string | null }
/** Earned badges by user ID. */
let badges: Record<string, EarnedBadge[]>
type Notification = { id: number; type: string; actorId?: string; badgeTitle?: string; postId?: number; albumId?: number; albumTitle?: string; createdAt: string; read: boolean }
/** Newest first, always for the logged-in user. */
let notifications: Notification[]
/** Who likes what, by "posts/7" or "comments/1", the latest first. */
let likes: Record<string, string[]>
let likeError: string | null
type Album = { id: number; title: string; description?: string; authorId: string; visibility: string; postIds: number[] }
/** Only those that the logged-in user may see. */
let albums: Album[]
let albumError: string | null
let feed: { id: number; content: string; authorId: string; publishedAt: string; pictureIds?: string[] }[]
let drafts: { id: number; content: string }[]
let published: object[]
let publishError: string | null
let editError: string | null
let events: { id: string; title: string; maxAttendees: number }[]
let participants: string[]
let joinError: string | null
let peoplePageSize: number
let pictureError: string | null
let commentError: { status: number; message: string } | null

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const mentorshipRequest = (requesterId: string, receiverId: string, message: string): MentorshipRequest => ({
  id: 'm1',
  requesterId,
  receiverId,
  message,
  status: 'PENDING',
  createdAt: '2026-12-28T10:00:00',
  declineReason: null,
  askAgainAt: null,
})

beforeEach(() => {
  comments = []
  requests = []
  commentError = null
  followers = { [ALICE]: [], [BOB]: [] }
  users = { ...initialUsers }
  likes = {}
  recommendations = {}
  notifications = []
  mentorshipRequests = []
  recommendationRequests = []
  mentorships = []
  mentorshipError = null
  badges = {}
  likeError = null
  albums = []
  albumError = null
  feed = []
  drafts = []
  published = [post]
  publishError = null
  editError = null
  events = [event]
  participants = []
  joinError = null
  peoplePageSize = 20
  pictureError = null
  // jsdom has neither of these
  URL.createObjectURL = () => 'blob:preview'
  URL.revokeObjectURL = () => {}
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true
  }
  session = null
  document.cookie = 'XSRF-TOKEN=csrf-value'
  vi.mocked(openPage).mockReset()
  vi.stubGlobal('fetch', async (request: Request) => {
    const url = new URL(request.url)
    const text = await request.text()
    if (url.pathname === '/api/v1/users/me/picture' && session) {
      requests.push({ method: request.method, url, csrf: request.headers.get('X-XSRF-TOKEN'), body: null })
      if (pictureError) return json({ message: pictureError }, 400)
      const { pictureId: _, ...rest } = users[session.id] as { pictureId?: string }
      users[session.id] = request.method === 'PUT' ? { ...rest, pictureId: `p${requests.length}` } : rest
      return new Response(null, { status: 204 })
    }
    const postPicture = url.pathname.match(/^\/api\/v1\/posts\/(\d+)\/pictures(?:\/(.+))?$/)
    if (postPicture) {
      requests.push({ method: request.method, url, csrf: request.headers.get('X-XSRF-TOKEN'), body: text })
      if (pictureError && text === pictureError) return json({ message: 'Storage is down' }, 503)
      type WithPictures = { id: number; pictureIds?: string[] }
      const change = <T,>(list: T[]) =>
        list.map((item) => {
          const { id, pictureIds = [] } = item as WithPictures
          if (id !== Number(postPicture[1])) return item
          return { ...item, pictureIds: text ? [...pictureIds, text] : pictureIds.filter((other) => other !== postPicture[2]) }
        })
      drafts = change(drafts)
      published = change(published)
      return text ? json('new-id') : new Response(null, { status: 204 })
    }
    const body = text ? JSON.parse(text) : null
    requests.push({ method: request.method, url, csrf: request.headers.get('X-XSRF-TOKEN'), body })
    if (!session) return new Response(null, { status: 401 })
    const viewer = session.id
    if (url.pathname === '/auth/me') return json(session)
    if (url.pathname === '/logout') {
      session = null
      return new Response(null, { status: 204, headers: { Location: 'http://keycloak.test/logout' } })
    }
    const path = url.pathname.replace('/api/v1', '')
    if (path.endsWith('/follow')) {
      const id = path.split('/')[2]
      followers[id] = request.method === 'PUT' ? [viewer] : []
      return new Response(null, { status: 204 })
    }
    if (path === '/events') {
      if (request.method === 'GET') return json(events)
      events = [...events, { ...body, id: 'e2' }]
      return json(events.at(-1), 201)
    }
    if (path.startsWith('/events/users/')) return json(participants.includes(path.split('/')[3]) ? [event] : [])
    if (path.startsWith('/events/')) {
      const id = path.split('/')[2]
      if (request.method === 'GET') return json(events.find((item) => item.id === id))
      events = events.filter((item) => item.id !== id)
      return new Response(null, { status: 204 })
    }
    if (path.startsWith('/event/')) {
      const [, , , action, id] = path.split('/')
      if (action === 'participants') return json(participants.map((userId) => users[userId]))
      if (joinError) return json({ message: joinError }, 400)
      participants = action === 'register' ? [...participants, id] : participants.filter((other) => other !== id)
      return new Response('', { status: 200 })
    }
    if (path.startsWith('/skills/mine') || path.startsWith('/goals')) {
      const id = viewer
      const [, kind, second, third] = path.split('/')
      const owner = users[id] as { skills?: Item[]; goals?: Item[] }
      const field = kind === 'skills' ? 'skills' : 'goals'
      const items = owner[field] ?? []
      const itemId = kind === 'skills' ? third : second
      if (request.method === 'POST') {
        if (items.some((item) => item.title === body.title)) return json({ message: 'You already have this skill' }, 400)
        const status = field === 'goals' ? 'ACTIVE' : undefined
        users[id] = { ...owner, [field]: [...items, { ...body, id: `new${items.length}`, status }] }
      } else if (request.method === 'PUT') {
        users[id] = {
          ...owner,
          [field]: items.map((item) => (item.id === itemId ? { ...item, status: 'COMPLETED' } : item)),
        }
      } else {
        users[id] = { ...owner, [field]: items.filter((item) => item.id !== itemId) }
        return new Response(field === 'skills' ? null : '', { status: field === 'skills' ? 204 : 200 })
      }
      return json({})
    }
    if (path === '/achievements/mine') {
      const locked = { badge: 'GOAL_GETTER', title: 'Goal Getter', description: 'Completed 5 goals', total: 2, goal: 5, earnedAt: null }
      return json([locked, ...(badges[viewer] ?? []).map((badge) => ({ ...badge, total: 1, goal: 1 }))])
    }
    if (path.startsWith('/achievements/users/')) return json(badges[path.split('/')[3]] ?? [])
    if (path === '/notifications/unread-count') return json({ count: notifications.filter(({ read }) => !read).length })
    if (path === '/notifications/read') {
      const lastSeenId = Number(url.searchParams.get('lastSeenId'))
      notifications = notifications.map((item) => (item.id <= lastSeenId ? { ...item, read: true } : item))
      return new Response(null, { status: 204 })
    }
    if (path === '/notifications') {
      const page = Number(url.searchParams.get('page'))
      return json({ content: notifications.slice(page * 20, (page + 1) * 20), last: (page + 1) * 20 >= notifications.length })
    }
    if (path === '/users/me') {
      const id = viewer
      users[id] = { ...users[id], ...body, ...(request.method === 'POST' && { id }) }
      return json(users[id])
    }
    if (path === '/countries') return json([{ id: 'c1', title: 'Italy' }])
    if (path === '/users') {
      const page = Number(url.searchParams.get('page'))
      const words = (url.searchParams.get('search') ?? '').toLowerCase().split(' ')
      const all = Object.values(users).filter((user) =>
        words.every((word) => JSON.stringify(user).toLowerCase().includes(word)),
      )
      return json({ content: all.slice(page * peoplePageSize, (page + 1) * peoplePageSize), last: (page + 1) * peoplePageSize >= all.length })
    }
    if (path.includes('/recommendation-request')) {
      const [, , id, , target] = path.split('/')
      if (request.method === 'GET') {
        return json({
          received: recommendationRequests.filter((item) => item.receiverId === viewer && item.status === 'PENDING'),
          sent: recommendationRequests.filter((item) => item.requesterId === viewer),
        })
      }
      if (target) recommendationRequests = recommendationRequests.filter((item) => item.id !== target)
      else if (request.method === 'DELETE') recommendationRequests = recommendationRequests.filter((item) => item.receiverId !== id)
      else recommendationRequests.push({ ...mentorshipRequest(viewer, id, body.message), skillIds: body.skillIds })
      return new Response(null, { status: 204 })
    }
    if (path.includes('/recommendations')) {
      const [, , id, , action] = path.split('/')
      const list = recommendations[id] ?? []
      if (request.method === 'PUT') {
        const old = list.find((item) => item.authorId === viewer)
        recommendationRequests = recommendationRequests.filter((item) => item.requesterId !== id || item.receiverId !== viewer)
        const saved = { id: 'r9', createdAt: '2026-12-27T10:00:00', ...old, ...body, authorId: viewer }
        recommendations[id] = [saved, ...list.filter((item) => item !== old)]
        return json(saved)
      }
      if (request.method === 'DELETE') {
        recommendations[id] = list.filter((item) => item.id !== action)
        return new Response(null, { status: 204 })
      }
      if (action !== 'summary') return json({ content: list, last: true })
      const skillIds = list.flatMap((item) => item.confirmedSkillIds)
      return json({
        writtenByMe: list.some((item) => item.authorId === viewer),
        writtenForMe: (recommendations[viewer] ?? []).some((item) => item.authorId === id),
        myRequest: recommendationRequests.find((item) => item.requesterId === viewer && item.receiverId === id) ?? null,
        confirmedSkills: [...new Set(skillIds)].map((skillId) => ({
          skillId,
          count: skillIds.filter((other) => other === skillId).length,
        })),
      })
    }
    if (/\/(mentorship|mentorship-requests|mentors|mentees)(\/|$)/.test(path)) {
      const [, , id, kind, target, answer] = path.split('/')
      const done = () => new Response(null, { status: 204 })
      if (request.method !== 'GET' && mentorshipError) return json({ message: mentorshipError }, 400)
      const sent = mentorshipRequests.filter((item) => item.requesterId === viewer)
      if (kind === 'mentorship-requests' && !target) {
        const received = mentorshipRequests.filter((item) => item.receiverId === viewer && item.status === 'PENDING')
        return json({ received, sent })
      }
      if (kind === 'mentorship-requests') {
        const asked = mentorshipRequests.find((item) => item.id === target)!
        mentorshipRequests = mentorshipRequests.filter((item) => item !== asked)
        if (answer === 'accept') mentorships.push({ mentorId: viewer, menteeId: asked.requesterId })
        return done()
      }
      if (kind === 'mentorship' && request.method === 'GET') {
        return json({
          mentorIds: mentorships.filter((item) => item.menteeId === id).map((item) => item.mentorId),
          menteeIds: mentorships.filter((item) => item.mentorId === id).map((item) => item.menteeId),
          myRequest: sent.find((item) => item.receiverId === id) ?? null,
        })
      }
      if (kind === 'mentorship' && request.method === 'PUT') mentorshipRequests.push(mentorshipRequest(viewer, id, body.message))
      else if (kind === 'mentorship') mentorshipRequests = mentorshipRequests.filter((item) => !sent.includes(item) || item.receiverId !== id)
      else mentorships = mentorships.filter((item) => (kind === 'mentors' ? item.menteeId !== viewer || item.mentorId !== target : item.mentorId !== viewer || item.menteeId !== target))
      return done()
    }
    if (path.startsWith('/users/')) {
      const id = path.slice('/users/'.length)
      if (!users[id]) return json({ message: 'Not found' }, 404)
      const followeeIds = Object.keys(followers).filter((other) => followers[other].includes(id))
      return json({ ...users[id], followerIds: followers[id], followeeIds })
    }
    if (path === `/posts/all/author/${ALICE}/published`) return json(published)
    if (path === `/posts/drafts/users/${ALICE}`) return json(drafts)
    if (path === '/posts/drafts') {
      const draft = { ...body, id: 20 + drafts.length, createdAt: [2026, 12, 26, 21, 40] }
      drafts = [draft, ...drafts]
      return json(draft)
    }
    if (path.endsWith('/publish')) {
      if (publishError) return json({ message: publishError }, 500)
      const id = Number(path.split('/')[2])
      const draft = { ...drafts.find((item) => item.id === id), publishedAt: [2026, 12, 26, 21, 41] }
      drafts = drafts.filter((item) => item.id !== id)
      published = [draft, ...published]
      return json(draft)
    }
    const albumDto = ({ postIds, ...album }: Album) => ({ ...album, postCount: postIds.length })
    if (/^\/albums(\/mine\/with-post)?(\/\d+)?(\/posts(\/\d+)?)?$/.test(path)) {
      if (request.method !== 'GET' && albumError) return json({ message: albumError }, 400)
      const [, , second, third, fourth] = path.split('/')
      if (second === 'mine') {
        return json(albums.filter((item) => item.authorId === viewer && item.postIds.includes(Number(fourth))).map(({ id }) => id))
      }
      if (!second) {
        if (request.method === 'GET') {
          return json(albums.filter((item) => item.authorId === url.searchParams.get('authorId')).map(albumDto))
        }
        const created = { ...body, id: 50 + albums.length, authorId: viewer, postIds: [] }
        albums = [created, ...albums]
        return json(albumDto(created), 201)
      }
      const album = albums.find((item) => item.id === Number(second))
      if (!album) return json({ message: "This album doesn't exist" }, 404)
      const change = (values: object) => {
        albums = albums.map((item) => (item === album ? { ...item, ...values } : item))
      }
      if (third) {
        if (request.method === 'GET') {
          return json((published as (typeof post)[]).filter(({ id }) => album.postIds.includes(id)))
        }
        const others = album.postIds.filter((id) => id !== Number(fourth))
        change({ postIds: request.method === 'PUT' ? [Number(fourth), ...others] : others })
        return new Response(null, { status: 204 })
      }
      if (request.method === 'DELETE') {
        albums = albums.filter((item) => item !== album)
        return new Response(null, { status: 204 })
      }
      if (request.method === 'PUT') change(body)
      return json(albumDto(albums.find((item) => item.id === album.id)!))
    }
    const likesDto = (kind: string, id: number) => {
      const all = likes[`${kind}/${id}`] ?? []
      return { id, count: all.length, likedByMe: all.includes(viewer), latestUserIds: all.slice(0, 5) }
    }
    if (path.endsWith('/likes')) {
      return json(url.searchParams.getAll('ids').map((id) => likesDto(path.split('/')[1], Number(id))))
    }
    if (path.endsWith('/like')) {
      if (likeError) return json({ message: likeError }, 404)
      const [, kind, id] = path.split('/')
      const others = (likes[`${kind}/${id}`] ?? []).filter((userId) => userId !== viewer)
      likes[`${kind}/${id}`] = request.method === 'PUT' ? [viewer, ...others] : others
      return json(likesDto(kind, Number(id)))
    }
    if (path === '/feed') {
      const after = url.searchParams.get('postId')
      const start = after ? feed.findIndex((item) => item.id === Number(after)) + 1 : 0
      return json({ dtos: feed.slice(start, start + 20) })
    }
    if (path === '/posts/edit') {
      if (editError) return json({ message: editError }, 403)
      for (const list of [drafts, published] as { id: number; content: string }[][]) {
        const index = list.findIndex((item) => item.id === body.id)
        if (index >= 0) return json((list[index] = { ...list[index], content: body.content }))
      }
    }
    if (path.endsWith('/soft-delete')) {
      const id = Number(path.split('/')[2])
      drafts = drafts.filter((item) => item.id !== id)
      published = published.filter((item) => (item as typeof post).id !== id)
      return new Response('', { status: 200 })
    }
    if (path === '/posts/7') return json(published.find((item) => (item as typeof post).id === 7))
    if (path === '/comments/counts') {
      return json(url.searchParams.getAll('postIds').map((id) => ({ postId: Number(id), count: id === '7' ? comments.length : 0 })))
    }
    if (path === '/comments/7') return json({ content: comments })
    if (path === '/comments/edit') {
      if (commentError) return json({ message: commentError.message }, commentError.status)
      comments = comments.map((item) => ((item as { id: number }).id === body.id ? { ...item, content: body.content, editedAt: [2026, 12, 26, 21, 45] } : item))
      return json(body)
    }
    if (request.method === 'DELETE' && /^\/comments\/\d+$/.test(path)) {
      comments = comments.filter((item) => (item as { id: number }).id !== Number(path.split('/')[2]))
      return new Response('', { status: 200 })
    }
    if (path === '/comments/new') {
      if (commentError) return json({ message: commentError.message }, commentError.status)
      const created = { ...body, id: comments.length + 1, createdAt: [2026, 12, 26, 21, 30] }
      comments.push(created)
      return json(created)
    }
    return json({ message: 'Not found' }, 404)
  })
})

const logIn = (id: string) => {
  const [firstName, lastName] = id === ALICE ? ['Alice', 'Klim'] : id === BOB ? ['Bob', 'Smith'] : ['Nina', 'New']
  session = { id, email: `${firstName.toLowerCase()}@example.com`, firstName, lastName }
}

function renderApp(path = '/', userId: string | null = ALICE) {
  if (userId) logIn(userId)
  render(
    <QueryClientProvider client={createQueryClient({ retry: false })}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

it('shows only the start page without a login', async () => {
  const user = userEvent.setup()
  renderApp('/posts/7', null)
  await user.click(await screen.findByRole('button', { name: 'Log in' }))
  expect(openPage).toHaveBeenLastCalledWith('/oauth2/authorization/keycloak')
  await user.click(screen.getByRole('button', { name: 'Sign up' }))
  expect(openPage).toHaveBeenLastCalledWith('/oauth2/authorization/keycloak?signup')
  expect(requests.map((request) => request.url.pathname)).toEqual(['/auth/me'])
})

it('says when the login did not work', async () => {
  renderApp('/?loginFailed', null)
  expect(await screen.findByRole('alert')).toHaveTextContent('The login did not work')
})

it('returns to the page the user wanted to see after the login', async () => {
  sessionStorage.setItem('returnTo', '/posts/7')
  renderApp()
  expect(await screen.findByRole('heading', { name: 'Hello world' })).toBeInTheDocument()
  expect(sessionStorage.getItem('returnTo')).toBeNull()
})

it('asks new users for their profile first', async () => {
  const user = userEvent.setup()
  renderApp('/feed', NINA)
  await screen.findByRole('heading', { name: /Create your profile/ })
  expect(screen.getByLabelText('First name')).toHaveValue('Nina')
  await user.type(screen.getByLabelText('City'), 'Turin')
  expect(screen.getByRole('button', { name: 'Create profile' })).toBeDisabled()
  await user.selectOptions(screen.getByLabelText('Country'), await screen.findByRole('option', { name: 'Italy' }))
  await user.click(screen.getByRole('button', { name: 'Create profile' }))

  expect(await screen.findByRole('heading', { name: 'Feed' })).toBeInTheDocument()
  expect(requests.find((request) => request.method === 'POST')).toMatchObject({
    csrf: 'csrf-value',
    body: { name: 'Nina', surname: 'New', city: 'Turin', countryId: 'c1', aboutMe: '' },
  })
})

it('logs out here and in Keycloak', async () => {
  const user = userEvent.setup()
  renderApp()
  await user.click(await screen.findByRole('button', { name: 'Log out' }))
  await waitFor(() => expect(vi.mocked(openPage).mock.calls[0]?.[0]).toBe('http://keycloak.test/logout'))
  expect(requests.find((request) => request.url.pathname === '/logout')!.csrf).toBe('csrf-value')
})

it('goes back to the start page when the login has expired', async () => {
  const user = userEvent.setup()
  renderApp()
  await screen.findByRole('link', { name: /Bob Smith/ })
  session = null
  await user.click(screen.getByRole('link', { name: 'Feed' }))
  expect(await screen.findByRole('button', { name: 'Log in' })).toBeInTheDocument()
})

it('loads more people', async () => {
  peoplePageSize = 1
  const user = userEvent.setup()
  renderApp()
  await screen.findByRole('link', { name: /Alice Klim/ })
  expect(screen.queryByRole('link', { name: /Bob Smith/ })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Show more people' }))
  expect(await screen.findByRole('link', { name: /Bob Smith/ })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Show more people' })).not.toBeInTheDocument()
})

it('goes from a user to their post and adds a comment', async () => {
  const user = userEvent.setup()
  renderApp('/', BOB)
  await user.click(await screen.findByRole('link', { name: /Alice Klim/ }))
  await user.click(await screen.findByRole('link', { name: /Hello world/ }))
  await screen.findByText(/No comments yet/)

  await user.type(screen.getByLabelText('Add a comment'), '  Nice post  ')
  await user.click(screen.getByRole('button', { name: 'Post comment' }))

  const comment = (await screen.findByText('Nice post')).closest('li')!
  expect(within(comment).getByRole('link', { name: 'Bob Smith' })).toBeInTheDocument()
  expect(screen.getByLabelText('Add a comment')).toHaveValue('')
  const sent = requests.find((request) => request.method === 'POST')!
  expect(sent.csrf).toBe('csrf-value')
  expect(sent.body).toEqual({ postId: 7, content: 'Nice post', authorId: BOB })
})

it('asks for comments with plain page and size parameters', async () => {
  renderApp('/posts/7')
  await screen.findByText(/No comments yet/)
  expect(requests.find((request) => request.url.pathname.endsWith('/comments/7'))!.url.search).toBe('?page=0&size=100')
})

it('keeps the text and shows the reason when a comment is refused', async () => {
  commentError = { status: 500, message: 'Only author can perform this action' }
  const user = userEvent.setup()
  renderApp('/posts/7')
  await user.type(await screen.findByLabelText('Add a comment'), 'Hi')
  await user.click(screen.getByRole('button', { name: 'Post comment' }))

  expect(await screen.findByRole('alert')).toHaveTextContent('Only author can perform this action')
  expect(screen.getByLabelText('Add a comment')).toHaveValue('Hi')
})

it('does not allow an empty comment', async () => {
  const user = userEvent.setup()
  renderApp('/posts/7')
  await user.type(await screen.findByLabelText('Add a comment'), '   ')
  expect(screen.getByRole('button', { name: 'Post comment' })).toBeDisabled()
})

const postCalls = () =>
  requests.filter((request) => request.method === 'POST').map((request) => request.url.pathname.replace('/api/v1', ''))

it('publishes a new post', async () => {
  const user = userEvent.setup()
  renderApp(`/users/${ALICE}`)
  await user.type(await screen.findByLabelText('Write a post'), ' My news ')
  await user.click(screen.getByRole('button', { name: 'Publish' }))

  expect(await screen.findByRole('link', { name: /My news/ })).toHaveAttribute('href', '/posts/20')
  expect(screen.getByLabelText('Write a post')).toHaveValue('')
  expect(screen.queryByRole('heading', { name: 'Drafts' })).not.toBeInTheDocument()
  expect(postCalls()).toEqual(['/posts/drafts', '/posts/20/publish'])
  expect(requests.find((request) => request.method === 'POST')!.body).toEqual({
    id: 0,
    content: 'My news',
    authorId: ALICE,
  })
})

it('saves a draft and publishes it later', async () => {
  const user = userEvent.setup()
  renderApp(`/users/${ALICE}`)
  await user.type(await screen.findByLabelText('Write a post'), 'For later')
  await user.click(screen.getByRole('button', { name: 'Save as draft' }))

  await screen.findByRole('heading', { name: 'Drafts' })
  expect(postCalls()).toEqual(['/posts/drafts'])
  expect(screen.queryByRole('link', { name: /For later/ })).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Publish draft' }))
  expect(await screen.findByRole('link', { name: /For later/ })).toBeInTheDocument()
})

it('keeps the text as a draft when publishing fails', async () => {
  publishError = 'Kafka is down'
  const user = userEvent.setup()
  renderApp(`/users/${ALICE}`)
  await user.type(await screen.findByLabelText('Write a post'), 'Important')
  await user.click(screen.getByRole('button', { name: 'Publish' }))

  expect(await screen.findByRole('alert')).toHaveTextContent('saved as a draft but could not be published: Kafka is down')
  expect(await screen.findByRole('button', { name: 'Publish draft' })).toBeInTheDocument()
  // Empty, so pressing Publish again cannot create the same post twice
  expect(screen.getByLabelText('Write a post')).toHaveValue('')
})

it('only offers to write posts on your own page', async () => {
  renderApp(`/users/${BOB}`)
  await screen.findByRole('heading', { name: 'Bob Smith' })
  expect(screen.queryByLabelText('Write a post')).not.toBeInTheDocument()
})

const feedPosts = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    id: 100 - index,
    content: `Feed post ${index + 1}.`,
    authorId: ALICE,
    publishedAt: '2026-12-26T21:24:51',
  }))

it('shows the feed and loads older posts', async () => {
  feed = feedPosts(23)
  const user = userEvent.setup()
  renderApp('/feed', BOB)

  expect(await screen.findByText('Feed post 1.')).toBeInTheDocument()
  expect(screen.getAllByText('26 Dec 2026, 21:24', { exact: false })).toHaveLength(20)
  expect(screen.queryByText('Feed post 21.')).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Show older posts' }))
  expect(await screen.findByText('Feed post 23.')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Show older posts' })).not.toBeInTheDocument()

  const feedRequests = requests.filter((request) => request.url.pathname === '/api/v1/feed')
  expect(feedRequests.map((request) => request.url.search)).toEqual(['', '?postId=81'])
})

it('explains an empty feed', async () => {
  renderApp('/feed')
  expect(await screen.findByText(/Nothing here yet/)).toBeInTheDocument()
})

it('follows and unfollows another user', async () => {
  const user = userEvent.setup()
  renderApp(`/users/${BOB}`)
  await user.click(await screen.findByRole('button', { name: 'Follow Bob Smith' }))

  const unfollow = await screen.findByRole('button', { name: 'Unfollow Bob Smith' })
  expect(screen.getByText('1 follower · 0 following')).toBeInTheDocument()
  expect(followers[BOB]).toEqual([ALICE])

  await user.click(unfollow)
  expect(await screen.findByRole('button', { name: 'Follow Bob Smith' })).toBeInTheDocument()
  expect(followers[BOB]).toEqual([])
})

it('does not offer to follow yourself', async () => {
  renderApp(`/users/${ALICE}`)
  await screen.findByRole('heading', { name: 'Alice Klim' })
  expect(screen.queryByRole('button', { name: /follow/i })).not.toBeInTheDocument()
})

it('edits your own post', async () => {
  const user = userEvent.setup()
  renderApp('/posts/7')
  await user.click(await screen.findByRole('button', { name: 'Edit' }))
  const box = screen.getByLabelText('Edit post')
  expect(box).toHaveValue('Hello world')
  await user.clear(box)
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  await user.type(box, 'Better text')
  await user.click(screen.getByRole('button', { name: 'Save' }))

  expect(await screen.findByRole('heading', { name: 'Better text' })).toBeInTheDocument()
  expect(requests.find((request) => request.url.pathname.endsWith('/edit'))!.body).toEqual({
    id: 7,
    content: 'Better text',
    authorId: ALICE,
  })
})

it('keeps the changed text when an edit is refused', async () => {
  editError = 'Only author can perform this action'
  const user = userEvent.setup()
  renderApp('/posts/7')
  await user.click(await screen.findByRole('button', { name: 'Edit' }))
  await user.type(screen.getByLabelText('Edit post'), '!')
  await user.click(screen.getByRole('button', { name: 'Save' }))

  expect(await screen.findByRole('alert')).toHaveTextContent('Only author can perform this action')
  expect(screen.getByLabelText('Edit post')).toHaveValue('Hello world!')
})

it('asks before deleting a post and then returns to your page', async () => {
  const user = userEvent.setup()
  renderApp('/posts/7')
  await user.click(await screen.findByRole('button', { name: 'Delete' }))
  await user.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(requests.some((request) => request.url.pathname.endsWith('/soft-delete'))).toBe(false)

  await user.click(screen.getByRole('button', { name: 'Delete' }))
  await user.click(screen.getByRole('button', { name: 'Yes, delete' }))
  expect(await screen.findByRole('heading', { name: 'Alice Klim' })).toBeInTheDocument()
  expect(await screen.findByText('No posts yet.')).toBeInTheDocument()
})

it('edits and deletes a draft', async () => {
  drafts = [{ id: 30, content: 'Idea' }]
  const user = userEvent.setup()
  renderApp(`/users/${ALICE}`)
  await user.click(await screen.findByRole('button', { name: 'Edit' }))
  await user.type(screen.getByLabelText('Edit post'), ' two')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('Idea two')).toBeInTheDocument()

  await user.click(await screen.findByRole('button', { name: 'Delete' }))
  await user.click(screen.getByRole('button', { name: 'Yes, delete' }))
  await waitFor(() => expect(screen.queryByText('Idea two')).not.toBeInTheDocument())
})

it("does not offer to change someone else's post", async () => {
  renderApp('/posts/7', BOB)
  await screen.findByRole('heading', { name: 'Hello world' })
  expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
})

it('edits your own profile', async () => {
  const user = userEvent.setup()
  renderApp(`/users/${ALICE}`)
  await user.click(await screen.findByRole('button', { name: 'Edit profile' }))
  const city = screen.getByLabelText('City')
  await user.clear(city)
  expect(screen.getByRole('button', { name: 'Save profile' })).toBeDisabled()
  await user.type(city, 'Milan')
  await user.type(screen.getByLabelText('About me'), 'Java dev')
  await user.click(screen.getByRole('button', { name: 'Save profile' }))

  expect(await screen.findByText('Milan')).toBeInTheDocument()
  expect(screen.getByText('Java dev')).toBeInTheDocument()
  const sent = requests.find((request) => request.url.pathname.endsWith('/users/me'))!
  expect(sent.body).toEqual({ name: 'Alice', surname: 'Klim', aboutMe: 'Java dev', city: 'Milan', experience: 5 })
})

it("shows someone else's skills and goals, but not their email or an edit button", async () => {
  const user = userEvent.setup()
  renderApp(`/users/${BOB}`)
  await user.click(await screen.findByRole('link', { name: 'Skills' }))
  expect(await screen.findByText('Java')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Remove Java' })).not.toBeInTheDocument()
  expect(screen.queryByLabelText('Add a skill')).not.toBeInTheDocument()
  await user.click(screen.getByRole('link', { name: 'Goals' }))
  expect(await screen.findByText('Learn Kafka')).toBeInTheDocument()
  expect(screen.queryByText('Java')).not.toBeInTheDocument()
  expect(screen.queryByText('bob@example.com')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Edit profile' })).not.toBeInTheDocument()
})

it('joins an event and cancels the registration', async () => {
  const user = userEvent.setup()
  renderApp('/events', BOB)
  await user.click(await screen.findByRole('link', { name: /Java meetup/ }))
  expect(await screen.findByText('0 of 1')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Delete event' })).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Join event' }))
  const leave = await screen.findByRole('button', { name: 'Cancel registration' })
  expect(screen.getByText('1 of 1')).toBeInTheDocument()
  expect(participants).toEqual([BOB])

  await user.click(screen.getByRole('link', { name: 'Events' }))
  expect(await screen.findByText(/You’re going/)).toBeInTheDocument()
  expect(leave).not.toBeInTheDocument()

  await user.click(screen.getByRole('link', { name: /Java meetup/ }))
  await user.click(await screen.findByRole('button', { name: 'Cancel registration' }))
  expect(await screen.findByRole('button', { name: 'Join event' })).toBeInTheDocument()
  expect(participants).toEqual([])
})

it('does not offer to join a full event', async () => {
  participants = [ALICE]
  renderApp('/events/e1', BOB)
  expect(await screen.findByText('This event is full.')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Join event' })).not.toBeInTheDocument()
})

it('separates past events and closes registration for them', async () => {
  events = [{ ...event, startDate: '2020-01-10T18:00:00', endDate: '2020-01-10T20:00:00' } as typeof event]
  const user = userEvent.setup()
  renderApp('/events')
  expect(await screen.findByRole('heading', { name: 'Past events' })).toBeInTheDocument()
  expect(screen.getByText(/No upcoming events/)).toBeInTheDocument()
  await user.click(screen.getByRole('link', { name: /Java meetup/ }))
  expect(await screen.findByText('Nobody yet.')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Join event' })).not.toBeInTheDocument()
})

it('shows why joining was refused', async () => {
  joinError = 'This event is full'
  const user = userEvent.setup()
  renderApp('/events/e1')
  await user.click(await screen.findByRole('button', { name: 'Join event' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('This event is full')
})

it('creates an event', async () => {
  const user = userEvent.setup()
  renderApp('/events/new')
  await user.type(await screen.findByLabelText('Title'), 'Kafka talk')
  await user.selectOptions(screen.getByLabelText('Type'), 'Presentation')
  await user.type(screen.getByLabelText('Location'), 'Online')
  fireEvent.change(screen.getByLabelText('Starts'), { target: { value: '2099-02-01T18:00' } })
  fireEvent.change(screen.getByLabelText('Ends'), { target: { value: '2099-02-01T17:00' } })
  expect(screen.getByRole('alert')).toHaveTextContent('The event must end after it starts.')
  expect(screen.getByRole('button', { name: 'Create event' })).toBeDisabled()

  fireEvent.change(screen.getByLabelText('Ends'), { target: { value: '2099-02-01T19:00' } })
  await user.click(screen.getByRole('button', { name: 'Create event' }))

  expect(await screen.findByRole('heading', { name: 'Kafka talk' })).toBeInTheDocument()
  expect(requests.find((request) => request.method === 'POST')!.body).toEqual({
    title: 'Kafka talk',
    eventType: 'PRESENTATION',
    startDate: '2099-02-01T18:00',
    endDate: '2099-02-01T19:00',
    location: 'Online',
    maxAttendees: 10,
    description: '',
    userId: ALICE,
    eventStatus: 'PLANNED',
  })
})

it('asks before deleting your event', async () => {
  const user = userEvent.setup()
  renderApp('/events/e1')
  await user.click(await screen.findByRole('button', { name: 'Delete event' }))
  expect(events).toHaveLength(1)
  await user.click(screen.getByRole('button', { name: 'Yes, delete' }))
  expect(await screen.findByText(/No upcoming events/)).toBeInTheDocument()
  expect(events).toEqual([])
})

it('adds and removes your skills', async () => {
  const user = userEvent.setup()
  renderApp(`/users/${ALICE}/skills`)
  expect(await screen.findByText(/No skills yet/)).toBeInTheDocument()
  const box = screen.getByLabelText('Add a skill')
  await user.type(box, ' SQL {Enter}')
  const remove = await screen.findByRole('button', { name: 'Remove SQL' })
  expect(box).toHaveValue('')

  await user.type(box, 'SQL{Enter}')
  expect(await screen.findByRole('alert')).toHaveTextContent('You already have this skill')

  await user.click(remove)
  expect(await screen.findByText(/No skills yet/)).toBeInTheDocument()
})

it('creates, completes and deletes a goal', async () => {
  const user = userEvent.setup()
  renderApp(`/users/${ALICE}/goals`)
  await user.type(await screen.findByLabelText(/New goal/), 'Go')
  expect(screen.getByRole('button', { name: 'Create goal' })).toBeDisabled()
  await user.type(screen.getByLabelText(/New goal/), ' deep')
  await user.type(screen.getByLabelText(/Details/), 'Every day')
  await user.click(screen.getByRole('button', { name: 'Create goal' }))

  await user.click(await screen.findByRole('button', { name: 'Mark as completed: Go deep' }))
  expect(await screen.findByText('Completed')).toBeInTheDocument()
  expect(screen.getByText('Every day')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Mark as completed/ })).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Delete goal: Go deep' }))
  await user.click(screen.getByRole('button', { name: 'Yes, delete' }))
  expect(await screen.findByText(/No goals yet/)).toBeInTheDocument()
})

it('allows three goals in progress, not counting completed ones', async () => {
  const goal = (id: string, status = 'ACTIVE') => ({ id, title: `Goal ${id}`, status })
  users[ALICE] = { ...users[ALICE], goals: [goal('1'), goal('2'), goal('3'), goal('4', 'COMPLETED')] }
  const user = userEvent.setup()
  renderApp(`/users/${ALICE}/goals`)
  expect(await screen.findByText(/You can have 3 goals in progress/)).toBeInTheDocument()
  expect(screen.queryByLabelText(/New goal/)).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Mark as completed: Goal 1' }))
  expect(await screen.findByLabelText(/New goal/)).toBeInTheDocument()
})

it("does not offer to change someone else's skills and goals", async () => {
  renderApp(`/users/${BOB}/goals`)
  await screen.findByText('Learn Kafka')
  expect(screen.queryByRole('button', { name: /Remove|Mark as completed|Delete/ })).not.toBeInTheDocument()
  expect(screen.queryByLabelText(/New goal/)).not.toBeInTheDocument()
})

it('likes a post and takes the like back', async () => {
  likes = { 'posts/7': [BOB] }
  const user = userEvent.setup()
  renderApp('/posts/7')
  const button = await screen.findByRole('button', { name: 'Like post: Hello world' })
  expect(button).toHaveAttribute('aria-pressed', 'false')
  expect(button).toHaveTextContent('1')
  expect(await screen.findByRole('link', { name: 'Bob Smith' })).toBeInTheDocument()

  await user.click(button)
  await waitFor(() => expect(button).toHaveAttribute('aria-pressed', 'true'))
  expect(button.parentElement).toHaveTextContent('2Liked by you and BSBob Smith')

  await user.click(button)
  await waitFor(() => expect(button).toHaveAttribute('aria-pressed', 'false'))
  expect(button.parentElement).toHaveTextContent('1Liked by BSBob Smith')
})

it('shows the 5 latest people and the number of others', async () => {
  const people = Array.from({ length: 7 }, (_, index) => `person-${index + 1}`)
  people.forEach((id, index) => (users[id] = { id, name: 'Person', surname: String(index + 1) }))
  likes = { 'posts/7': people }
  renderApp('/posts/7')

  expect(await screen.findByText(/and 2 others/)).toHaveTextContent(/^Liked by .* and 2 others$/)
  await waitFor(() => {
    const names = screen.getAllByRole('link', { name: /^Person/ }).map((link) => link.lastChild?.textContent)
    expect(names).toEqual(['Person 1', 'Person 2', 'Person 3', 'Person 4', 'Person 5'])
  })
})

it('likes a comment', async () => {
  comments = [
    { id: 1, content: 'First', authorId: BOB, createdAt: [2026, 12, 26, 21, 30] },
    { id: 2, content: 'Second', authorId: BOB, createdAt: [2026, 12, 26, 21, 31] },
  ]
  const user = userEvent.setup()
  renderApp('/posts/7')
  await user.click(await screen.findByRole('button', { name: 'Like comment: Second' }))

  await waitFor(() => expect(screen.getByRole('button', { name: 'Like comment: Second' })).toHaveTextContent('1'))
  expect(screen.getByRole('button', { name: 'Like comment: First' })).toHaveTextContent('0')
  expect(likes).toEqual({ 'comments/2': [ALICE] })
})

it('likes posts in the feed, loaded with one request', async () => {
  feed = feedPosts(3)
  const user = userEvent.setup()
  renderApp('/feed', BOB)
  await user.click(await screen.findByRole('button', { name: 'Like post: Feed post 2.' }))

  expect(await screen.findByText('Liked by you')).toBeInTheDocument()
  expect(requests.filter((request) => request.url.pathname.endsWith('/likes'))).toHaveLength(1)
})

it('shows why a like was refused', async () => {
  likeError = "This post doesn't exist"
  const user = userEvent.setup()
  renderApp('/posts/7')
  const button = await screen.findByRole('button', { name: 'Like post: Hello world' })
  await user.click(button)

  expect(await screen.findByRole('alert')).toHaveTextContent("This post doesn't exist")
  expect(button).toHaveAttribute('aria-pressed', 'false')
})

const twoComments = () => [
  { id: 1, content: 'From Bob', authorId: BOB, createdAt: [2026, 12, 26, 21, 30] },
  { id: 2, content: 'From Alice', authorId: ALICE, createdAt: [2026, 12, 26, 21, 31] },
]

it('edits only your own comment', async () => {
  comments = twoComments()
  const user = userEvent.setup()
  renderApp('/posts/7')
  await user.click(await screen.findByRole('button', { name: 'Edit comment: From Alice' }))
  expect(screen.queryByRole('button', { name: 'Edit comment: From Bob' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Delete comment: From Bob' })).not.toBeInTheDocument()

  const box = screen.getByLabelText('Edit comment')
  await user.clear(box)
  await user.type(box, 'Better comment')
  await user.click(screen.getByRole('button', { name: 'Save' }))

  expect(await screen.findByText('Better comment')).toBeInTheDocument()
  // Only the changed comment gets the mark
  expect(screen.getByText(/edited/).closest('li')).toHaveTextContent('Better comment')
  expect(screen.getByTitle('Edited 26 Dec 2026, 21:45')).toBeInTheDocument()
  expect(screen.queryByLabelText('Edit comment')).not.toBeInTheDocument()
  expect(requests.find((request) => request.url.pathname.endsWith('/comments/edit'))!.body).toEqual({
    id: 2,
    postId: 7,
    content: 'Better comment',
    authorId: ALICE,
  })
})

it('keeps the changed comment when the edit is refused', async () => {
  comments = twoComments()
  commentError = { status: 403, message: 'Only author can perform this action' }
  const user = userEvent.setup()
  renderApp('/posts/7')
  await user.click(await screen.findByRole('button', { name: 'Edit comment: From Alice' }))
  await user.type(screen.getByLabelText('Edit comment'), '!')
  await user.click(screen.getByRole('button', { name: 'Save' }))

  expect(await screen.findByRole('alert')).toHaveTextContent('Only author can perform this action')
  expect(screen.getByLabelText('Edit comment')).toHaveValue('From Alice!')
})

it('asks before deleting a comment', async () => {
  comments = twoComments()
  const user = userEvent.setup()
  renderApp('/posts/7')
  await user.click(await screen.findByRole('button', { name: 'Delete comment: From Alice' }))
  await user.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(comments).toHaveLength(2)

  await user.click(screen.getByRole('button', { name: 'Delete comment: From Alice' }))
  await user.click(screen.getByRole('button', { name: 'Yes, delete' }))
  await waitFor(() => expect(screen.queryByText('From Alice')).not.toBeInTheDocument())
  expect(screen.getByText('From Bob')).toBeInTheDocument()
})

it('writes, changes and deletes a recommendation', async () => {
  const user = userEvent.setup()
  renderApp(`/users/${BOB}/recommendations`)
  expect(await screen.findByText('No recommendations yet.')).toBeInTheDocument()
  await user.click(await screen.findByRole('button', { name: 'Write a recommendation' }))
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  await user.type(screen.getByLabelText('Your recommendation'), ' Great teammate ')
  await user.click(screen.getByRole('checkbox', { name: 'Java' }))
  await user.click(screen.getByRole('button', { name: 'Save' }))

  expect(await screen.findByText('Great teammate')).toBeInTheDocument()
  expect(screen.getByText('Confirmed skills: Java')).toBeInTheDocument()
  expect(requests.find((request) => request.method === 'PUT')!.body).toEqual({
    content: 'Great teammate',
    confirmedSkillIds: ['s1'],
  })
  // Only one recommendation per person
  expect(screen.queryByRole('button', { name: 'Write a recommendation' })).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Edit your recommendation' }))
  expect(screen.getByRole('checkbox', { name: 'Java' })).toBeChecked()
  await user.type(screen.getByLabelText('Your recommendation'), '!')
  await user.click(screen.getByRole('checkbox', { name: 'Java' }))
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('Great teammate!')).toBeInTheDocument()
  expect(screen.queryByText('Confirmed skills: Java')).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Delete recommendation: Great teammate!' }))
  await user.click(screen.getByRole('button', { name: 'Yes, delete' }))
  expect(await screen.findByText('No recommendations yet.')).toBeInTheDocument()
  expect(await screen.findByRole('button', { name: 'Write a recommendation' })).toBeInTheDocument()
})

const fromAlice = () => ({
  id: 'r1',
  authorId: ALICE,
  content: 'Knows Java well',
  confirmedSkillIds: ['s1'],
  createdAt: '2026-12-27T10:00:00',
})

it('lets you delete, but not change, what others wrote about you', async () => {
  recommendations = { [BOB]: [fromAlice()] }
  const user = userEvent.setup()
  renderApp(`/users/${BOB}/recommendations`, BOB)
  await user.click(await screen.findByRole('button', { name: 'Delete recommendation: Knows Java well' }))
  expect(screen.queryByRole('button', { name: 'Edit your recommendation' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Write a recommendation' })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Yes, delete' }))
  expect(await screen.findByText('No recommendations yet.')).toBeInTheDocument()
})

it("does not offer to change recommendations between other people", async () => {
  users[NINA] = { id: NINA, name: 'Nina', surname: 'New' }
  recommendations = { [BOB]: [fromAlice()] }
  renderApp(`/users/${BOB}/recommendations`, NINA)
  expect(await screen.findByText('Knows Java well')).toBeInTheDocument()
  expect(await screen.findByRole('button', { name: 'Write a recommendation' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^(Edit your|Delete) recommendation/ })).not.toBeInTheDocument()
})

it('searches for people', async () => {
  const user = userEvent.setup()
  renderApp()
  await screen.findByRole('link', { name: /Alice Klim/ })
  await user.type(screen.getByRole('searchbox'), 'bob smith')
  await waitFor(() => expect(screen.queryByRole('link', { name: /Alice Klim/ })).not.toBeInTheDocument())
  expect(screen.getByRole('link', { name: /Bob Smith/ })).toBeInTheDocument()

  await user.clear(screen.getByRole('searchbox'))
  await user.type(screen.getByRole('searchbox'), 'zzz')
  expect(await screen.findByText('Nobody found for “zzz”.')).toBeInTheDocument()

  await user.clear(screen.getByRole('searchbox'))
  expect(await screen.findByRole('link', { name: /Alice Klim/ })).toBeInTheDocument()
})

it('opens a search from the address', async () => {
  renderApp('/?search=bob')
  expect(await screen.findByRole('link', { name: /Bob Smith/ })).toBeInTheDocument()
  expect(screen.getByRole('searchbox')).toHaveValue('bob')
  expect(screen.queryByRole('link', { name: /Alice Klim/ })).not.toBeInTheDocument()
})

const pictures = () => Array.from(document.querySelectorAll('img')).map((image) => image.getAttribute('src'))

it('uploads and removes your own picture', async () => {
  const user = userEvent.setup()
  renderApp(`/users/${ALICE}`)
  await user.click(await screen.findByRole('button', { name: 'Edit profile' }))
  expect(await screen.findByText('AK')).toBeInTheDocument()
  await screen.findByRole('button', { name: 'Upload picture' })
  await user.upload(screen.getByLabelText('Picture file'), new File(['x'], 'me.png', { type: 'image/png' }))

  expect(await screen.findByRole('button', { name: 'Change picture' })).toBeInTheDocument()
  expect(pictures()[0]).toMatch(new RegExp(`^/api/v1/users/${ALICE}/pictures/p\\d+\\?size=LARGE$`))
  expect(requests.find((request) => request.method === 'PUT')!.csrf).toBe('csrf-value')

  await user.click(screen.getByRole('button', { name: 'Remove picture' }))
  await user.click(screen.getByRole('button', { name: 'Yes, delete' }))
  expect(await screen.findByRole('button', { name: 'Upload picture' })).toBeInTheDocument()
  expect(screen.getByText('AK')).toBeInTheDocument()
  expect(pictures()).toEqual([])
})

it('refuses wrong files before sending them, and shows what the backend says', async () => {
  const user = userEvent.setup({ applyAccept: false })
  renderApp(`/users/${ALICE}`)
  await user.click(await screen.findByRole('button', { name: 'Edit profile' }))
  await screen.findByRole('button', { name: 'Upload picture' })
  const input = screen.getByLabelText('Picture file')
  await user.upload(input, new File(['x'], 'me.pdf', { type: 'application/pdf' }))
  expect(await screen.findByText(/Choose a JPG or PNG picture/)).toBeInTheDocument()
  await user.upload(input, new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'big.png', { type: 'image/png' }))
  expect(await screen.findByText(/at most 5 MB/)).toBeInTheDocument()
  expect(requests.filter((request) => request.method === 'PUT')).toEqual([])

  pictureError = 'This file is not a JPG or PNG picture'
  await user.upload(input, new File(['x'], 'fake.png', { type: 'image/png' }))
  expect(await screen.findByText(/This file is not a JPG or PNG picture/)).toBeInTheDocument()
})

it('shows initials when a picture does not load, and no upload for other people', async () => {
  users[BOB] = { ...users[BOB], pictureId: 'gone' }
  renderApp(`/users/${BOB}`)
  await waitFor(() => expect(pictures()).toHaveLength(1))
  fireEvent.error(document.querySelector('img')!)
  expect(await screen.findByText('BS')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /picture/ })).not.toBeInTheDocument()
})

const notification = (id: number, type: string, read = false) => ({
  id,
  type,
  actorId: BOB,
  createdAt: '2026-12-27T10:00:00Z',
  read,
  ...(type.startsWith('POST') || type.startsWith('COMMENT') ? { postId: 7 } : {}),
})

it('counts new notifications and marks them as read on their page', async () => {
  notifications = [
    notification(5, 'RECOMMENDED'),
    notification(4, 'FOLLOWED'),
    notification(3, 'POST_COMMENTED'),
    notification(2, 'COMMENT_LIKED', true),
    notification(1, 'POST_LIKED', true),
  ]
  const user = userEvent.setup()
  renderApp()
  await user.click(await screen.findByRole('link', { name: 'Notifications, 3 new' }))

  expect(await screen.findAllByRole('link', { name: 'Bob Smith' })).toHaveLength(5)
  const texts = screen.getAllByRole('listitem').map((item) => item.querySelector('p')!.textContent!.replace('BS', ''))
  expect(texts).toEqual([
    'Bob Smith wrote a recommendation for you',
    'Bob Smith started following you',
    'Bob Smith commented on your post',
    'Bob Smith liked your comment',
    'Bob Smith liked your post',
  ])
  expect(screen.getAllByText('New')).toHaveLength(3)
  expect(screen.getAllByRole('link', { name: 'your post' })[0]).toHaveAttribute('href', '/posts/7')
  expect(screen.getByRole('link', { name: 'a recommendation' })).toHaveAttribute('href', `/users/${ALICE}/recommendations`)

  expect(await screen.findByRole('link', { name: 'Notifications' })).toBeInTheDocument()
  const marked = requests.filter((request) => request.method === 'PUT')
  expect(marked).toHaveLength(1)
  expect(marked[0].url.search).toBe('?lastSeenId=5')
  expect(marked[0].csrf).toBe('csrf-value')
})

it('loads older notifications and does not mark read ones again', async () => {
  notifications = Array.from({ length: 25 }, (_, index) => notification(25 - index, 'FOLLOWED', true))
  const user = userEvent.setup()
  renderApp('/notifications')
  await user.click(await screen.findByRole('button', { name: 'Show older notifications' }))
  await waitFor(() => expect(screen.getAllByText(/started following you/)).toHaveLength(25))
  expect(screen.queryByRole('button', { name: 'Show older notifications' })).not.toBeInTheDocument()
  expect(requests.filter((request) => request.method === 'PUT')).toEqual([])
})

it('tells about mentorship requests and answers', async () => {
  notifications = [
    notification(3, 'MENTORSHIP_REQUESTED'),
    notification(2, 'MENTORSHIP_ACCEPTED'),
    notification(1, 'MENTORSHIP_DECLINED'),
  ]
  renderApp('/notifications')
  expect(await screen.findByText(/asked you to be their mentor/)).toBeInTheDocument()
  expect(screen.getByText(/accepted your request and is now your mentor/)).toBeInTheDocument()
  for (const name of ['See your requests', 'your mentorship request']) {
    expect(screen.getByRole('link', { name })).toHaveAttribute('href', `/users/${ALICE}/mentorship`)
  }
})

it('says when there are no notifications', async () => {
  renderApp('/notifications')
  expect(await screen.findByText(/^Nothing yet/)).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Notifications' })).toBeInTheDocument()
})

const firstWords = {
  badge: 'FIRST_WORDS',
  title: 'First Words',
  description: 'Published the first post',
  earnedAt: '2026-12-27T10:00:00Z',
}

it('shows your earned badges first, and your progress for the others', async () => {
  badges = { [ALICE]: [firstWords] }
  renderApp(`/users/${ALICE}/badges`)

  const earned = (await screen.findByText('First Words')).closest('li')!
  expect(earned).toHaveTextContent('Earned 27 Dec 2026')
  expect(earned.nextElementSibling).toHaveTextContent('Goal Getter')
  expect(earned.nextElementSibling).toHaveTextContent('2 of 5')
  expect(screen.getAllByRole('progressbar')).toHaveLength(1)
  expect(screen.getByRole('progressbar', { name: 'Progress for Goal Getter' })).toHaveAttribute('value', '2')
})

it("shows someone else's badges without asking for progress", async () => {
  badges = { [BOB]: [firstWords] }
  renderApp(`/users/${BOB}/badges`)

  expect(await screen.findByText('First Words')).toBeInTheDocument()
  expect(screen.queryByText('Goal Getter')).not.toBeInTheDocument()
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  expect(requests.some((request) => request.url.pathname.endsWith('/achievements/mine'))).toBe(false)
})

it('says when someone has no badges', async () => {
  renderApp(`/users/${BOB}/badges`)
  expect(await screen.findByText('No badges yet.')).toBeInTheDocument()
})

it('tells about a new badge', async () => {
  notifications = [
    { id: 1, type: 'BADGE_EARNED', badgeTitle: 'Storyteller', createdAt: '2026-12-27T10:00:00Z', read: false },
  ]
  renderApp('/notifications')
  expect(await screen.findByText(/You earned the badge/)).toHaveTextContent('You earned the badge Storyteller')
  expect(screen.getByRole('link', { name: 'Storyteller' })).toHaveAttribute('href', `/users/${ALICE}/badges`)
})

it('asks someone to be your mentor and takes it back', async () => {
  const user = userEvent.setup()
  renderApp(`/users/${BOB}/mentorship`)
  await user.click(await screen.findByRole('button', { name: 'Ask to be my mentor' }))
  expect(screen.getByRole('button', { name: 'Send request' })).toBeDisabled()
  await user.type(screen.getByLabelText('What would you like to learn from Bob Smith?'), ' Teach me Kafka ')
  await user.click(screen.getByRole('button', { name: 'Send request' }))

  expect(await screen.findByText('Teach me Kafka')).toBeInTheDocument()
  expect(requests.find((request) => request.method === 'PUT')!.body).toEqual({ message: 'Teach me Kafka' })
  expect(screen.queryByRole('button', { name: 'Ask to be my mentor' })).not.toBeInTheDocument()

  await user.click(await screen.findByRole('button', { name: 'Take back your mentorship request to Bob Smith' }))
  expect(await screen.findByRole('button', { name: 'Ask to be my mentor' })).toBeInTheDocument()
})

it('keeps the message when asking fails', async () => {
  mentorshipError = 'You already asked this person'
  const user = userEvent.setup()
  renderApp(`/users/${BOB}/mentorship`)
  await user.click(await screen.findByRole('button', { name: 'Ask to be my mentor' }))
  await user.type(screen.getByLabelText(/What would you like/), 'Please')
  await user.click(screen.getByRole('button', { name: 'Send request' }))
  expect(await screen.findByText('You already asked this person')).toBeInTheDocument()
  expect(screen.getByLabelText(/What would you like/)).toHaveValue('Please')
})

it('accepts a request and ends the mentorship later', async () => {
  mentorshipRequests = [mentorshipRequest(BOB, ALICE, 'Teach me Java')]
  const user = userEvent.setup()
  renderApp(`/users/${ALICE}/mentorship`)
  expect(await screen.findByText('Teach me Java')).toBeInTheDocument()
  await user.click(await screen.findByRole('button', { name: 'Accept Bob Smith as your mentee' }))

  const mentees = await screen.findByRole('list', { name: 'Mentees' })
  expect(within(mentees).getByRole('link', { name: /Bob Smith/ })).toBeInTheDocument()
  expect(screen.queryByText('Teach me Java')).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'End mentorship with Bob Smith' }))
  expect(mentorships).toHaveLength(1)
  await user.click(screen.getByRole('button', { name: 'Yes, end it' }))
  expect(await screen.findByText('No mentors or mentees yet.')).toBeInTheDocument()
  expect(requests.at(-1)!.method).toBe('GET')
  expect(requests.some((request) => request.url.pathname.endsWith(`/me/mentees/${BOB}`))).toBe(true)
})

it('declines a request with an optional reason', async () => {
  mentorshipRequests = [mentorshipRequest(BOB, ALICE, 'Teach me Java')]
  const user = userEvent.setup()
  renderApp(`/users/${ALICE}/mentorship`)
  await user.click(await screen.findByRole('button', { name: 'Decline the mentorship request from Bob Smith' }))
  await user.type(screen.getByLabelText(/^Reason/), 'No time')
  await user.click(screen.getByRole('button', { name: 'Decline request' }))
  await waitFor(() => expect(screen.queryByText('Teach me Java')).not.toBeInTheDocument())
  expect(requests.find((request) => request.method === 'PUT')!.body).toEqual({ reason: 'No time' })
})

it('shows why a request was declined and when to ask again', async () => {
  mentorshipRequests = [
    { ...mentorshipRequest(ALICE, BOB, 'Please'), status: 'REJECTED', declineReason: 'No time', askAgainAt: '2027-03-28T10:00:00' },
  ]
  renderApp(`/users/${BOB}/mentorship`)
  expect(await screen.findByText(/You can ask again on 28 Mar 2027/)).toBeInTheDocument()
  expect(screen.getByText('Reason: No time')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Ask to be my mentor' })).not.toBeInTheDocument()
})

it("shows someone else's mentorships without buttons to end them", async () => {
  mentorships = [{ mentorId: BOB, menteeId: ALICE }]
  renderApp(`/users/${BOB}/mentorship`)
  expect(await screen.findByRole('list', { name: 'Mentees' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /End mentorship/ })).not.toBeInTheDocument()
  // Bob already is your mentor
  expect(screen.queryByRole('button', { name: 'Ask to be my mentor' })).not.toBeInTheDocument()
  expect(requests.some((request) => request.url.pathname.endsWith('/mentorship-requests'))).toBe(false)
})

it('tells about recommendation requests', async () => {
  notifications = [notification(2, 'RECOMMENDATION_REQUESTED'), notification(1, 'RECOMMENDATION_DECLINED')]
  renderApp('/notifications')
  expect(await screen.findByText(/asked you for a recommendation/)).toBeInTheDocument()
  for (const name of ['See your requests', 'your request for a recommendation']) {
    expect(screen.getByRole('link', { name })).toHaveAttribute('href', `/users/${ALICE}/recommendations`)
  }
})

it('asks for a recommendation with skills and takes it back', async () => {
  users[ALICE] = { ...users[ALICE], skills: [{ id: 's1', title: 'Java' }, { id: 's2', title: 'Kafka' }] }
  const user = userEvent.setup()
  renderApp(`/users/${BOB}/recommendations`)
  await user.click(await screen.findByRole('button', { name: 'Ask for a recommendation' }))
  await user.type(screen.getByLabelText('Your message to Bob Smith'), ' Please ')
  await user.click(await screen.findByRole('checkbox', { name: 'Kafka' }))
  await user.click(screen.getByRole('button', { name: 'Send request' }))

  await user.click(await screen.findByRole('button', { name: 'Take back your recommendation request to Bob Smith' }))
  expect(requests.find((request) => request.method === 'PUT')!.body).toEqual({ message: 'Please', skillIds: ['s2'] })
  expect(await screen.findByRole('button', { name: 'Ask for a recommendation' })).toBeInTheDocument()
})

it('answers a request by writing the recommendation', async () => {
  recommendationRequests = [{ ...mentorshipRequest(BOB, ALICE, 'We built the feed together'), skillIds: ['s1'] }]
  const user = userEvent.setup()
  renderApp(`/users/${ALICE}/recommendations`)
  expect(await screen.findByText('We built the feed together')).toBeInTheDocument()
  const write = await screen.findByRole('button', { name: 'Write a recommendation for Bob Smith' })
  await waitFor(() => expect(write).toBeEnabled())
  await user.click(write)
  expect(screen.getByText('They would like you to confirm: Java')).toBeInTheDocument()
  // The author decides which skills to confirm
  expect(screen.getByRole('checkbox', { name: 'Java' })).not.toBeChecked()
  await user.type(screen.getByLabelText('Your recommendation'), 'Great teammate')
  await user.click(screen.getByRole('button', { name: 'Save' }))

  await waitFor(() => expect(screen.queryByText('We built the feed together')).not.toBeInTheDocument())
  expect(recommendations[BOB][0]).toMatchObject({ authorId: ALICE, content: 'Great teammate', confirmedSkillIds: [] })
})

it('declines a recommendation request', async () => {
  recommendationRequests = [{ ...mentorshipRequest(BOB, ALICE, 'Please'), skillIds: [] }]
  const user = userEvent.setup()
  renderApp(`/users/${ALICE}/recommendations`)
  await user.click(await screen.findByRole('button', { name: 'Decline the recommendation request from Bob Smith' }))
  await user.click(screen.getByRole('button', { name: 'Decline request' }))
  await waitFor(() => expect(screen.queryByText('Please')).not.toBeInTheDocument())
  expect(requests.find((request) => request.method === 'PUT')!.body).toEqual({ reason: '' })
})

it('does not offer to ask someone who already recommended you', async () => {
  recommendations = { [ALICE]: [{ ...fromAlice(), authorId: BOB }] }
  renderApp(`/users/${BOB}/recommendations`)
  expect(await screen.findByRole('button', { name: 'Write a recommendation' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Ask for a recommendation' })).not.toBeInTheDocument()
})

const kafkaAlbum = (authorId = ALICE): Album => ({
  id: 5,
  title: 'Kafka',
  description: 'All about queues',
  authorId,
  visibility: 'ALL_USERS',
  postIds: [7],
})

it('creates an album on your own profile', async () => {
  const user = userEvent.setup()
  renderApp(`/users/${ALICE}/albums`)
  await user.click(await screen.findByRole('button', { name: 'Create album' }))
  expect(screen.getByRole('button', { name: 'Save album' })).toBeDisabled()
  await user.type(screen.getByLabelText('Album title'), ' Travel ')
  await user.selectOptions(screen.getByLabelText('Who can see it'), 'Only my followers')
  await user.click(screen.getByRole('button', { name: 'Save album' }))

  // Opens the new album, because the next thing to do is adding posts
  expect(await screen.findByRole('heading', { name: 'Travel' })).toBeInTheDocument()
  expect(albums[0]).toMatchObject({ title: 'Travel', visibility: 'ONLY_SUBSCRIBERS' })

  await user.click(await screen.findByRole('link', { name: '← All albums' }))
  const card = await screen.findByRole('link', { name: /Travel/ })
  expect(card).toHaveAttribute('href', '/albums/50')
  expect(card).toHaveTextContent('0 posts · Only my followers')
})

it('keeps the form open and says why an album was not saved', async () => {
  albumError = 'You can have at most 100 albums'
  const user = userEvent.setup()
  renderApp(`/users/${ALICE}/albums`)
  await user.click(await screen.findByRole('button', { name: 'Create album' }))
  await user.type(screen.getByLabelText('Album title'), 'Travel')
  await user.click(screen.getByRole('button', { name: 'Save album' }))

  expect(await screen.findByRole('alert')).toHaveTextContent('You can have at most 100 albums')
  expect(screen.getByLabelText('Album title')).toHaveValue('Travel')
})

it("shows someone else's album with its posts and likes it, without edit buttons", async () => {
  albums = [kafkaAlbum()]
  const user = userEvent.setup()
  renderApp(`/users/${ALICE}/albums`, BOB)
  await user.click(await screen.findByRole('link', { name: /Kafka/ }))

  expect(await screen.findByRole('heading', { name: 'Kafka' })).toBeInTheDocument()
  expect(screen.getByText('All about queues')).toBeInTheDocument()
  expect(await screen.findByRole('link', { name: /Hello world/ })).toHaveAttribute('href', '/posts/7')
  expect(screen.queryByRole('button', { name: /Edit|Delete|Create album|Add/ })).not.toBeInTheDocument()

  await user.click(await screen.findByRole('button', { name: 'Like album: Kafka' }))
  expect(await screen.findByText('Liked by you')).toBeInTheDocument()
  expect(likes).toEqual({ 'albums/5': [BOB] })
})

it('changes and deletes your own album', async () => {
  albums = [kafkaAlbum()]
  const user = userEvent.setup()
  renderApp('/albums/5')
  await user.click(await screen.findByRole('button', { name: 'Edit' }))
  expect(screen.getByLabelText('Description (optional)')).toHaveValue('All about queues')
  await user.clear(screen.getByLabelText('Album title'))
  await user.type(screen.getByLabelText('Album title'), 'Queues')
  await user.click(screen.getByRole('button', { name: 'Save album' }))
  expect(await screen.findByRole('heading', { name: 'Queues' })).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Delete' }))
  expect(screen.getByRole('group', { name: 'Delete album' })).toHaveTextContent('Your posts stay.')
  await user.click(screen.getByRole('button', { name: 'Yes, delete' }))
  expect(await screen.findByText('No albums yet.')).toBeInTheDocument()
  expect(albums).toEqual([])
})

it('says when an album is hidden or gone', async () => {
  renderApp('/albums/5')
  expect(await screen.findByRole('alert')).toHaveTextContent("This album doesn't exist")
})

it('puts your own post in an album and takes it out', async () => {
  albums = [{ ...kafkaAlbum(), postIds: [] }]
  const user = userEvent.setup()
  renderApp('/posts/7')
  const box = await screen.findByRole('checkbox', { name: 'Kafka' })
  expect(box).not.toBeChecked()

  await user.click(box)
  await waitFor(() => expect(box).toBeChecked())
  expect(albums[0].postIds).toEqual([7])

  await waitFor(() => expect(box).toBeEnabled())
  await user.click(box)
  await waitFor(() => expect(box).not.toBeChecked())
  expect(albums[0].postIds).toEqual([])
})

it("does not offer albums on someone else's post", async () => {
  albums = [kafkaAlbum(BOB)]
  renderApp('/posts/7', BOB)
  await screen.findByRole('button', { name: 'Like post: Hello world' })
  expect(screen.queryByText('In your albums')).not.toBeInTheDocument()
})

it('tells you who liked your album', async () => {
  notifications = [
    { id: 1, type: 'ALBUM_LIKED', actorId: BOB, albumId: 5, albumTitle: 'Kafka', createdAt: '2026-12-28T10:00:00Z', read: false },
  ]
  renderApp('/notifications')
  const link = await screen.findByRole('link', { name: 'Kafka' })
  expect(link).toHaveAttribute('href', '/albums/5')
  expect(link.closest('li')).toHaveTextContent('liked your album Kafka')
})

it('opens the tabs of a profile and shows requests that wait for an answer', async () => {
  mentorshipRequests = [mentorshipRequest(BOB, ALICE, 'Teach me Java')]
  const user = userEvent.setup()
  renderApp(`/users/${ALICE}`)
  expect(await screen.findByRole('link', { name: 'Posts' })).toHaveAttribute('aria-current', 'page')
  expect(screen.queryByText('Teach me Java')).not.toBeInTheDocument()

  await user.click(await screen.findByRole('link', { name: 'Mentorship, 1 waiting for your answer' }))
  expect(await screen.findByText('Teach me Java')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Posts' })).not.toHaveAttribute('aria-current')
  expect(screen.queryByLabelText('Write a post')).not.toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Alice Klim' })).toBeInTheDocument()
})

it('shows how many people confirmed a skill', async () => {
  recommendations = { [BOB]: [fromAlice()] }
  renderApp(`/users/${BOB}/skills`)
  expect(await screen.findByTitle('Confirmed by 1 person')).toHaveTextContent('1')
})

it('opens the posts when the address has an unknown tab', async () => {
  renderApp(`/users/${ALICE}/nonsense`)
  expect(await screen.findByLabelText('Write a post')).toBeInTheDocument()
})

it("says when someone else has no skills or goals, and never asks for their requests", async () => {
  users[NINA] = { id: NINA, name: 'Nina', surname: 'New' }
  const user = userEvent.setup()
  renderApp(`/users/${NINA}/skills`)
  expect(await screen.findByText('No skills yet.')).toBeInTheDocument()
  await user.click(screen.getByRole('link', { name: 'Goals' }))
  expect(await screen.findByText('No goals yet.')).toBeInTheDocument()
  expect(requests.some((request) => request.url.pathname.endsWith('-requests'))).toBe(false)
})

it('adds posts on the page of your album and takes them out', async () => {
  albums = [{ ...kafkaAlbum(), postIds: [] }]
  const user = userEvent.setup()
  renderApp('/albums/5')
  await user.click(await screen.findByRole('button', { name: 'Add posts' }))
  const box = await screen.findByRole('checkbox', { name: 'Hello world' })
  await user.click(box)
  await waitFor(() => expect(box).toBeChecked())
  expect(albums[0].postIds).toEqual([7])

  await user.click(screen.getByRole('button', { name: 'Done' }))
  expect(screen.getByRole('link', { name: /Hello world/ })).toHaveAttribute('href', '/posts/7')

  await user.click(screen.getByRole('button', { name: 'Add or remove posts' }))
  await user.click(await screen.findByRole('checkbox', { name: 'Hello world' }))
  await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Hello world' })).not.toBeChecked())
  await user.click(screen.getByRole('button', { name: 'Done' }))
  expect(screen.getByText('No posts yet.')).toBeInTheDocument()
})

it('says why a post could not be added', async () => {
  albums = [{ ...kafkaAlbum(), postIds: [] }]
  albumError = 'An album can have at most 100 posts'
  const user = userEvent.setup()
  renderApp('/albums/5')
  await user.click(await screen.findByRole('button', { name: 'Add posts' }))
  await user.click(await screen.findByRole('checkbox', { name: 'Hello world' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('at most 100 posts')
  expect(screen.getByRole('checkbox', { name: 'Hello world' })).not.toBeChecked()
})

it('offers to write a first post when there is nothing to add', async () => {
  published = []
  albums = [{ ...kafkaAlbum(), postIds: [] }]
  const user = userEvent.setup()
  renderApp('/albums/5')
  await user.click(await screen.findByRole('button', { name: 'Add posts' }))
  expect(await screen.findByRole('link', { name: 'Write your first one' })).toHaveAttribute('href', `/users/${ALICE}`)
})

it('shows the number of comments in the feed and opens the post ready to comment', async () => {
  comments = twoComments()
  feed = [{ id: 7, content: 'Hello world', authorId: ALICE, publishedAt: '2026-12-26T21:24:51' }, ...feedPosts(2)]
  const user = userEvent.setup()
  renderApp('/feed', BOB)
  const link = await screen.findByRole('link', { name: 'Comment on post: Hello world, 2 comments' })
  expect(link).toHaveTextContent('2')
  expect(screen.getByRole('link', { name: 'Comment on post: Feed post 1., 0 comments' })).toHaveTextContent('0')
  expect(requests.filter((request) => request.url.pathname.endsWith('/comments/counts'))).toHaveLength(1)

  await user.click(link)
  expect(await screen.findByText('From Alice')).toBeInTheDocument()
  await waitFor(() => expect(screen.getByLabelText('Add a comment')).toHaveFocus())
})

it('does not move to the comment field when a post is opened in another way', async () => {
  comments = twoComments()
  renderApp('/posts/7', BOB)
  expect(await screen.findByText('From Alice')).toBeInTheDocument()
  expect(screen.getByLabelText('Add a comment')).not.toHaveFocus()
})

it('tells authors why nobody else sees their post or comment', async () => {
  published = [{ ...post, hidden: true }]
  const badDraft = { id: 8, content: 'Bad draft', authorId: ALICE, hidden: true }
  drafts = [badDraft]
  comments = [
    { id: 1, postId: 7, content: 'Bad comment', authorId: ALICE, hidden: true },
    { id: 2, postId: 7, content: 'Good comment', authorId: ALICE, hidden: false },
  ]
  const user = userEvent.setup()
  renderApp(`/users/${ALICE}`, ALICE)
  expect(await screen.findByText(/^This draft has a forbidden word/)).toBeInTheDocument()

  await user.click(await screen.findByRole('link', { name: /Only you can see this post/ }))
  expect(await screen.findByText(/^Only you can see this post, because it has a forbidden word/)).toBeInTheDocument()
  expect((await screen.findByText(/^Only you can see this comment/)).closest('li')).toHaveTextContent('Bad comment')
})

const picture = (name: string, type = 'image/png') => new File([name], `${name}.png`, { type })
const pictureCalls = () =>
  requests.filter((request) => request.url.pathname.includes('/pictures')).map(({ method, body }) => `${method} ${body}`)
const postPictures = (size: string) =>
  pictures().filter((address) => address?.includes('/posts/') && address.endsWith(size)).map((address) => address!.match(/pictures\/(.+)\?/)![1])

it('publishes a post with the chosen pictures in order', async () => {
  const user = userEvent.setup()
  renderApp(`/users/${ALICE}`, ALICE)
  await user.type(await screen.findByLabelText('Write a post'), 'My trip')
  await user.upload(screen.getByLabelText('Picture files'), [picture('one'), picture('two'), picture('three')])
  await user.click(screen.getByRole('button', { name: 'Remove picture 2' }))
  expect(within(screen.getByRole('list', { name: 'Chosen pictures' })).getAllByRole('img').map((image) => image.getAttribute('alt'))).toEqual(['one.png', 'three.png'])

  await user.click(screen.getByRole('button', { name: 'Publish' }))
  expect(await screen.findByRole('link', { name: /My trip/ })).toBeInTheDocument()
  expect(postPictures('SMALL')).toEqual(['one', 'three'])
  expect(pictureCalls()).toEqual(['POST one', 'POST three'])
  expect(postCalls().at(-1)).toBe('/posts/20/publish')
  expect(screen.queryByRole('list', { name: 'Chosen pictures' })).not.toBeInTheDocument()
})

it('refuses wrong files and more than four pictures', async () => {
  const user = userEvent.setup({ applyAccept: false })
  renderApp(`/users/${ALICE}`, ALICE)
  const input = await screen.findByLabelText('Picture files')
  await user.upload(input, picture('film', 'video/mp4'))
  expect(screen.getByText('Choose a JPG or PNG picture.')).toBeInTheDocument()

  await user.upload(input, ['1', '2', '3', '4', '5'].map((name) => picture(name)))
  expect(screen.getByText('A post can have at most 4 pictures.')).toBeInTheDocument()
  expect(screen.getAllByRole('button', { name: /^Remove picture/ })).toHaveLength(4)
  expect(screen.getByRole('button', { name: 'Add pictures' })).toBeDisabled()
})

it('keeps the post as a draft when a picture fails', async () => {
  pictureError = 'two'
  const user = userEvent.setup()
  renderApp(`/users/${ALICE}`, ALICE)
  await user.type(await screen.findByLabelText('Write a post'), 'My trip')
  await user.upload(screen.getByLabelText('Picture files'), [picture('one'), picture('two')])
  await user.click(screen.getByRole('button', { name: 'Publish' }))

  expect(await screen.findByText(/saved as a draft but not all pictures could be added: Storage is down/)).toBeInTheDocument()
  expect(await screen.findByRole('button', { name: 'Publish draft' })).toBeInTheDocument()
  expect(postPictures('SMALL')).toEqual(['one'])
  expect(postCalls().some((path) => path.endsWith('/publish'))).toBe(false)
})

it('changes the pictures of a post only when it is saved', async () => {
  published = [{ ...post, pictureIds: ['a', 'b'] }]
  const user = userEvent.setup()
  renderApp('/posts/7', ALICE)
  await user.click(await screen.findByRole('button', { name: 'Edit' }))
  await user.click(screen.getByRole('button', { name: 'Remove picture 1' }))
  await user.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(postPictures('SMALL')).toEqual(['a', 'b'])
  expect(pictureCalls()).toEqual([])

  await user.click(screen.getByRole('button', { name: 'Edit' }))
  await user.click(screen.getByRole('button', { name: 'Remove picture 1' }))
  await user.upload(screen.getByLabelText('Picture files'), [picture('c'), picture('d')])
  pictureError = 'd'
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('Storage is down')).toBeInTheDocument()

  // The second try sends only what is still missing
  pictureError = null
  await user.click(screen.getByRole('button', { name: 'Save' }))
  await screen.findByRole('button', { name: 'Edit' })
  expect(postPictures('SMALL')).toEqual(['b', 'c', 'd'])
  expect(pictureCalls()).toEqual(['DELETE ', 'POST c', 'POST d', 'POST d'])
})

it('shows pictures in the feed and opens them in full size on the post page', async () => {
  published = [{ ...post, pictureIds: ['a', 'b'] }]
  feed = [{ id: 7, content: 'Hello world', authorId: ALICE, publishedAt: '2026-12-26T21:24:51', pictureIds: ['a', 'b'] }, ...feedPosts(1)]
  const user = userEvent.setup()
  renderApp('/feed', BOB)
  await user.click(await screen.findByRole('link', { name: 'Open post with pictures: Hello world' }))
  await user.click(await screen.findByRole('button', { name: 'Open picture 2 of 2' }))
  expect(postPictures('LARGE')).toEqual(['b'])
  await user.click(screen.getByRole('button', { name: 'Next' }))
  expect(postPictures('LARGE')).toEqual(['a'])
  await user.click(screen.getByRole('button', { name: 'Close' }))
  expect(postPictures('LARGE')).toEqual([])
})
