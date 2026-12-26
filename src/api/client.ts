import createClient from 'openapi-fetch'
import type { components as PostComponents, paths as PostPaths } from './generated/post-service'
import type { components as UserComponents, paths as UserPaths } from './generated/user-service'

export type User = UserComponents['schemas']['UserDto']
export type Post = PostComponents['schemas']['PostDto']
export type FeedPost = PostComponents['schemas']['RedisPostDto']
export type Comment = PostComponents['schemas']['CommentDto']

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const options = {
  baseUrl: window.location.origin,
  // Looked up on every call so that tests can replace it
  fetch: (request: Request) => globalThis.fetch(request),
}
const users = createClient<UserPaths>(options)
const posts = createClient<PostPaths>(options)

const COMMENTS_LIMIT = 100

type Result<T> = { data?: T; error?: unknown; response: Response }

async function unwrap<T>(call: Promise<Result<T>>): Promise<T> {
  const { data, error, response } = await call
  if (!response.ok || data === undefined) {
    throw new ApiError(response.status, messageFrom(error, response.status))
  }
  return data
}

/** For calls that answer without a body. */
async function checkOk(call: Promise<Result<unknown>>): Promise<void> {
  const { error, response } = await call
  if (!response.ok) throw new ApiError(response.status, messageFrom(error, response.status))
}

function messageFrom(error: unknown, status: number): string {
  if (typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string') {
    return error.message
  }
  return status >= 500
    ? 'The backend did not answer. Check that both services are running.'
    : `The request failed (${status}).`
}

const as = (viewerId: string) => ({ 'x-user-id': viewerId })

export function getUser(viewerId: string, userId: string): Promise<User> {
  return unwrap(users.GET('/api/v1/users/{userId}', { params: { header: as(viewerId), path: { userId } } }))
}

export function getPublishedPosts(viewerId: string, userId: string): Promise<Post[]> {
  return unwrap(
    posts.GET('/api/v1/posts/all/author/{userId}/published', { params: { header: as(viewerId), path: { userId } } }),
  )
}

export function getPost(viewerId: string, id: number): Promise<Post> {
  return unwrap(posts.GET('/api/v1/posts/{id}', { params: { header: as(viewerId), path: { id } } }))
}

export async function getComments(viewerId: string, postId: number): Promise<Comment[]> {
  const page = await unwrap(
    posts.GET('/api/v1/comments/{postId}', {
      params: { header: as(viewerId), path: { postId }, query: { pageable: { page: 0, size: COMMENTS_LIMIT } } },
      // Spring expects ?page=0&size=100, not a nested "pageable" object
      querySerializer: ({ pageable }) => `page=${pageable.page}&size=${pageable.size}`,
    }),
  )
  return page.content ?? []
}

export function addComment(viewerId: string, postId: number, content: string): Promise<Comment> {
  return unwrap(
    posts.POST('/api/v1/comments/new', {
      params: { header: as(viewerId) },
      body: { postId, content, authorId: viewerId },
    }),
  )
}

export function getDrafts(viewerId: string): Promise<Post[]> {
  return unwrap(
    posts.GET('/api/v1/posts/drafts/users/{id}', { params: { header: as(viewerId), path: { id: viewerId } } }),
  )
}

export function createDraft(viewerId: string, content: string): Promise<Post> {
  return unwrap(
    posts.POST('/api/v1/posts/drafts', {
      params: { header: as(viewerId) },
      // The backend requires an id here but replaces it with a new one
      body: { id: 0, content, authorId: viewerId },
    }),
  )
}

export function publishPost(viewerId: string, id: number): Promise<Post> {
  return unwrap(posts.POST('/api/v1/posts/{id}/publish', { params: { header: as(viewerId), path: { id } } }))
}

/** The backend sends this many posts per call, or fewer when there are no more. */
export const FEED_PAGE_SIZE = 20

/** Newest posts by people the viewer follows, or the ones that come after `afterPostId`. */
export async function getFeed(viewerId: string, afterPostId?: number): Promise<FeedPost[]> {
  const feed = await unwrap(
    posts.GET('/api/v1/feed', {
      // The API description leaves out this header, but the backend needs it
      headers: as(viewerId),
      params: { query: { postId: afterPostId } },
    }),
  )
  return feed.dtos ?? []
}

export function follow(viewerId: string, followeeId: string): Promise<void> {
  return checkOk(
    users.PUT('/api/v1/users/{followeeId}/follow', { params: { header: as(viewerId), path: { followeeId } } }),
  )
}

export function unfollow(viewerId: string, followeeId: string): Promise<void> {
  return checkOk(
    users.DELETE('/api/v1/users/{followeeId}/follow', { params: { header: as(viewerId), path: { followeeId } } }),
  )
}

export function editPost(viewerId: string, id: number, content: string): Promise<Post> {
  return unwrap(
    posts.PUT('/api/v1/posts/edit', {
      params: { header: as(viewerId) },
      body: { id, content, authorId: viewerId },
    }),
  )
}

export function deletePost(viewerId: string, id: number): Promise<void> {
  return checkOk(
    posts.PUT('/api/v1/posts/{id}/soft-delete', {
      params: { header: as(viewerId), path: { id } },
      // The answer has no body, so there is no JSON to read
      parseAs: 'text',
    }),
  )
}

/** The longest post or comment the backend accepts. */
export const MAX_TEXT_LENGTH = 4096

export type ProfileUpdate = UserComponents['schemas']['UpdateProfileDto']

export function updateProfile(viewerId: string, profile: ProfileUpdate): Promise<User> {
  return unwrap(users.PUT('/api/v1/users/me', { params: { header: as(viewerId) }, body: profile }))
}

export type AppEvent = UserComponents['schemas']['EventDto']
export type NewEvent = Omit<AppEvent, 'id' | 'userId' | 'eventStatus' | 'relatedSkills'>

// The API description leaves out the user header for events, so these calls pass it as a plain header

export function getEvents(viewerId: string): Promise<AppEvent[]> {
  return unwrap(
    users.GET('/api/v1/events', {
      headers: as(viewerId), params: { query: { filter: {} } },
      // Spring expects each filter as its own parameter, and we don't filter yet
      querySerializer: () => '',
    }),
  )
}

export function getJoinedEvents(viewerId: string): Promise<AppEvent[]> {
  return unwrap(
    users.GET('/api/v1/events/users/{userId}/participated', {
      headers: as(viewerId), params: { path: { userId: viewerId } },
    }),
  )
}

export function getEvent(viewerId: string, id: string): Promise<AppEvent> {
  return unwrap(users.GET('/api/v1/events/{id}', { headers: as(viewerId), params: { path: { id } } }))
}

export function getParticipants(viewerId: string, eventId: string): Promise<User[]> {
  return unwrap(
    users.GET('/api/v1/event/{eventId}/participants', { headers: as(viewerId), params: { path: { eventId } } }),
  )
}

export function createEvent(viewerId: string, event: NewEvent): Promise<AppEvent> {
  return unwrap(
    users.POST('/api/v1/events', {
      headers: as(viewerId),
      body: { ...event, userId: viewerId, eventStatus: 'PLANNED' },
    }),
  )
}

export function deleteEvent(viewerId: string, id: string): Promise<void> {
  return checkOk(users.DELETE('/api/v1/events/{id}', { headers: as(viewerId), params: { path: { id } } }))
}

export function joinEvent(viewerId: string, eventId: string): Promise<void> {
  return checkOk(
    users.POST('/api/v1/event/{eventId}/register/{userId}', {
      headers: as(viewerId), params: { path: { eventId, userId: viewerId } },
      // The answer has no body, so there is no JSON to read
      parseAs: 'text',
    }),
  )
}

export function leaveEvent(viewerId: string, eventId: string): Promise<void> {
  return checkOk(
    users.POST('/api/v1/event/{eventId}/unregister/{userId}', {
      headers: as(viewerId), params: { path: { eventId, userId: viewerId } },
      parseAs: 'text',
    }),
  )
}

export type Goal = UserComponents['schemas']['GoalDto']

// The API description leaves out the user header for skills and goals too

export function addSkill(viewerId: string, title: string): Promise<void> {
  return checkOk(users.POST('/api/v1/skills/mine', { headers: as(viewerId), body: { title } }))
}

export function removeSkill(viewerId: string, skillId: string): Promise<void> {
  return checkOk(
    users.DELETE('/api/v1/skills/mine/{skillId}', { headers: as(viewerId), params: { path: { skillId } } }),
  )
}

export function createGoal(viewerId: string, title: string, description: string): Promise<void> {
  return checkOk(users.POST('/api/v1/goals', { headers: as(viewerId), body: { title, description } }))
}

export function completeGoal(viewerId: string, goalId: string): Promise<void> {
  return checkOk(
    users.PUT('/api/v1/goals/{goalId}/complete', { headers: as(viewerId), params: { path: { goalId } } }),
  )
}

export function deleteGoal(viewerId: string, goalId: string): Promise<void> {
  return checkOk(
    users.DELETE('/api/v1/goals/{goalId}', {
      headers: as(viewerId),
      params: { path: { goalId } },
      // The answer has no body, so there is no JSON to read
      parseAs: 'text',
    }),
  )
}
