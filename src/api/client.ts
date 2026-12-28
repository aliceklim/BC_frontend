import createClient from 'openapi-fetch'
import type {
  components as AchievementComponents,
  paths as AchievementPaths,
} from './generated/achievement-service'
import type {
  components as NotificationComponents,
  paths as NotificationPaths,
} from './generated/notification-service'
import type { components as PostComponents, paths as PostPaths } from './generated/post-service'
import type { components as UserComponents, paths as UserPaths } from './generated/user-service'

export type User = UserComponents['schemas']['UserDto']
export type Post = PostComponents['schemas']['PostDto']
export type FeedPost = PostComponents['schemas']['RedisPostDto']
export type Comment = PostComponents['schemas']['CommentDto']
export type Likes = PostComponents['schemas']['LikesDto']
export type LikeKind = 'posts' | 'comments' | 'albums'

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

function csrfToken(): string {
  return document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/)?.[1] ?? ''
}

const options = {
  baseUrl: window.location.origin,
  // Looked up on every call so that tests can replace it
  fetch: (request: Request) => {
    // Proves to the gateway that a change comes from this app and not from another website
    if (request.method !== 'GET') request.headers.set('X-XSRF-TOKEN', csrfToken())
    return globalThis.fetch(request)
  },
}
const users = createClient<UserPaths>(options)
const posts = createClient<PostPaths>(options)
const notifications = createClient<NotificationPaths>(options)
const achievements = createClient<AchievementPaths>(options)

const COMMENTS_LIMIT = 100
/** The backend sends the likes or the number of comments of this many things per call. */
const IDS_LIMIT = 100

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
    ? 'The backend did not answer. Check that the gateway and both services are running.'
    : `The request failed (${status}).`
}

export type Me = { id: string; email: string; firstName: string | null; lastName: string | null }

/** The logged-in user, or null when nobody is logged in. */
export async function getMe(): Promise<Me | null> {
  const response = await globalThis.fetch(new Request(`${options.baseUrl}/auth/me`))
  if (response.status === 401) return null
  if (!response.ok) throw new ApiError(response.status, messageFrom(null, response.status))
  return response.json()
}

/** Logs out of this app and returns the address that logs out of Keycloak too. */
export async function logOut(): Promise<string> {
  const response = await options.fetch(new Request(`${options.baseUrl}/logout`, { method: 'POST' }))
  if (!response.ok) throw new ApiError(response.status, messageFrom(null, response.status))
  return response.headers.get('Location') ?? '/'
}

export type PeoplePage = UserComponents['schemas']['PageUserDto']

/** The longest search the backend accepts. */
export const MAX_SEARCH_LENGTH = 100

/** Everyone, or only the people whose name, city, country or skills contain every word of the search. */
export function getPeople(search: string, page: number): Promise<PeoplePage> {
  return unwrap(users.GET('/api/v1/users', { params: { query: { search: search || undefined, page } } }))
}

export type Country = UserComponents['schemas']['CountryDto']

export function getCountries(): Promise<Country[]> {
  return unwrap(users.GET('/api/v1/countries'))
}

export type NewProfile = UserComponents['schemas']['CreateProfileDto']

export function createProfile(profile: NewProfile): Promise<User> {
  return unwrap(users.POST('/api/v1/users/me', { body: profile }))
}

export function getUser(userId: string): Promise<User> {
  return unwrap(users.GET('/api/v1/users/{userId}', { params: { path: { userId } } }))
}

export function getPublishedPosts(userId: string): Promise<Post[]> {
  return unwrap(
    posts.GET('/api/v1/posts/all/author/{userId}/published', { params: { path: { userId } } }),
  )
}

export function getPost(id: number): Promise<Post> {
  return unwrap(posts.GET('/api/v1/posts/{id}', { params: { path: { id } } }))
}

export async function getComments(postId: number): Promise<Comment[]> {
  const page = await unwrap(
    posts.GET('/api/v1/comments/{postId}', {
      params: { path: { postId }, query: { pageable: { page: 0, size: COMMENTS_LIMIT } } },
      // Spring expects ?page=0&size=100, not a nested "pageable" object
      querySerializer: ({ pageable }) => `page=${pageable.page}&size=${pageable.size}`,
    }),
  )
  return page.content ?? []
}

export function addComment(viewerId: string, postId: number, content: string): Promise<Comment> {
  return unwrap(
    posts.POST('/api/v1/comments/new', {
       body: { postId, content, authorId: viewerId },
    }),
  )
}

export function editComment(viewerId: string, postId: number, id: number, content: string): Promise<Comment> {
  return unwrap(posts.PUT('/api/v1/comments/edit', { body: { id, postId, content, authorId: viewerId } }))
}

export function deleteComment(id: number): Promise<void> {
  return checkOk(
    posts.DELETE('/api/v1/comments/{commentId}', {
      params: { path: { commentId: id } },
      // The answer has no body, so there is no JSON to read
      parseAs: 'text',
    }),
  )
}

export async function getLikes(kind: LikeKind, ids: number[]): Promise<Likes[]> {
  const calls: Promise<Likes[]>[] = []
  for (let start = 0; start < ids.length; start += IDS_LIMIT) {
    const params = { query: { ids: ids.slice(start, start + IDS_LIMIT) } }
    calls.push(unwrap(posts.GET(`/api/v1/${kind}/likes`, { params })))
  }
  return (await Promise.all(calls)).flat()
}

export type CommentCount = PostComponents['schemas']['CommentCountDto']

export async function getCommentCounts(postIds: number[]): Promise<CommentCount[]> {
  const calls: Promise<CommentCount[]>[] = []
  for (let start = 0; start < postIds.length; start += IDS_LIMIT) {
    const params = { query: { postIds: postIds.slice(start, start + IDS_LIMIT) } }
    calls.push(unwrap(posts.GET('/api/v1/comments/counts', { params })))
  }
  return (await Promise.all(calls)).flat()
}

/** Adds or removes the like of the logged-in user and returns the new likes. */
export function setLiked(kind: LikeKind, id: number, liked: boolean): Promise<Likes> {
  switch (kind) {
    case 'posts': {
      const path = { params: { path: { postId: id } } }
      return unwrap(liked ? posts.PUT('/api/v1/posts/{postId}/like', path) : posts.DELETE('/api/v1/posts/{postId}/like', path))
    }
    case 'comments': {
      const path = { params: { path: { commentId: id } } }
      return unwrap(
        liked
          ? posts.PUT('/api/v1/comments/{commentId}/like', path)
          : posts.DELETE('/api/v1/comments/{commentId}/like', path),
      )
    }
    case 'albums': {
      const path = { params: { path: { albumId: id } } }
      return unwrap(
        liked ? posts.PUT('/api/v1/albums/{albumId}/like', path) : posts.DELETE('/api/v1/albums/{albumId}/like', path),
      )
    }
  }
}

export function getDrafts(viewerId: string): Promise<Post[]> {
  return unwrap(
    posts.GET('/api/v1/posts/drafts/users/{id}', { params: { path: { id: viewerId } } }),
  )
}

export function createDraft(viewerId: string, content: string): Promise<Post> {
  return unwrap(
    posts.POST('/api/v1/posts/drafts', {
       // The backend requires an id here but replaces it with a new one
      body: { id: 0, content, authorId: viewerId },
    }),
  )
}

export function publishPost(id: number): Promise<Post> {
  return unwrap(posts.POST('/api/v1/posts/{id}/publish', { params: { path: { id } } }))
}

/** The backend sends this many posts per call, or fewer when there are no more. */
export const FEED_PAGE_SIZE = 20

/** Newest posts by people the viewer follows, or the ones that come after `afterPostId`. */
export async function getFeed(afterPostId?: number): Promise<FeedPost[]> {
  const feed = await unwrap(
    posts.GET('/api/v1/feed', {
      params: { query: { postId: afterPostId } },
    }),
  )
  return feed.dtos ?? []
}

export function follow(followeeId: string): Promise<void> {
  return checkOk(
    users.PUT('/api/v1/users/{followeeId}/follow', { params: { path: { followeeId } } }),
  )
}

export function unfollow(followeeId: string): Promise<void> {
  return checkOk(
    users.DELETE('/api/v1/users/{followeeId}/follow', { params: { path: { followeeId } } }),
  )
}

export function editPost(viewerId: string, id: number, content: string): Promise<Post> {
  return unwrap(
    posts.PUT('/api/v1/posts/edit', {
       body: { id, content, authorId: viewerId },
    }),
  )
}

export function deletePost(id: number): Promise<void> {
  return checkOk(
    posts.PUT('/api/v1/posts/{id}/soft-delete', {
      params: { path: { id } },
      // The answer has no body, so there is no JSON to read
      parseAs: 'text',
    }),
  )
}

/** The longest post or comment the backend accepts. */
export const MAX_TEXT_LENGTH = 4096

export type ProfileUpdate = UserComponents['schemas']['UpdateProfileDto']

export function updateProfile(profile: ProfileUpdate): Promise<User> {
  return unwrap(users.PUT('/api/v1/users/me', {  body: profile }))
}

export type AppEvent = UserComponents['schemas']['EventDto']
export type NewEvent = Omit<AppEvent, 'id' | 'userId' | 'eventStatus' | 'relatedSkills'>

export function getEvents(): Promise<AppEvent[]> {
  return unwrap(
    users.GET('/api/v1/events', {
      params: { query: { filter: {} } },
      // Spring expects each filter as its own parameter, and we don't filter yet
      querySerializer: () => '',
    }),
  )
}

export function getJoinedEvents(viewerId: string): Promise<AppEvent[]> {
  return unwrap(
    users.GET('/api/v1/events/users/{userId}/participated', {
      params: { path: { userId: viewerId } },
    }),
  )
}

export function getEvent(id: string): Promise<AppEvent> {
  return unwrap(users.GET('/api/v1/events/{id}', { params: { path: { id } } }))
}

export function getParticipants(eventId: string): Promise<User[]> {
  return unwrap(
    users.GET('/api/v1/event/{eventId}/participants', { params: { path: { eventId } } }),
  )
}

export function createEvent(viewerId: string, event: NewEvent): Promise<AppEvent> {
  return unwrap(
    users.POST('/api/v1/events', {
      body: { ...event, userId: viewerId, eventStatus: 'PLANNED' },
    }),
  )
}

export function deleteEvent(id: string): Promise<void> {
  return checkOk(users.DELETE('/api/v1/events/{id}', { params: { path: { id } } }))
}

export function joinEvent(viewerId: string, eventId: string): Promise<void> {
  return checkOk(
    users.POST('/api/v1/event/{eventId}/register/{userId}', {
      params: { path: { eventId, userId: viewerId } },
      // The answer has no body, so there is no JSON to read
      parseAs: 'text',
    }),
  )
}

export function leaveEvent(viewerId: string, eventId: string): Promise<void> {
  return checkOk(
    users.POST('/api/v1/event/{eventId}/unregister/{userId}', {
      params: { path: { eventId, userId: viewerId } },
      parseAs: 'text',
    }),
  )
}

export type Goal = UserComponents['schemas']['GoalDto']

export function addSkill(title: string): Promise<void> {
  return checkOk(users.POST('/api/v1/skills/mine', { body: { title } }))
}

export function removeSkill(skillId: string): Promise<void> {
  return checkOk(
    users.DELETE('/api/v1/skills/mine/{skillId}', { params: { path: { skillId } } }),
  )
}

export function createGoal(title: string, description: string): Promise<void> {
  return checkOk(users.POST('/api/v1/goals', { body: { title, description } }))
}

export function completeGoal(goalId: string): Promise<void> {
  return checkOk(
    users.PUT('/api/v1/goals/{goalId}/complete', { params: { path: { goalId } } }),
  )
}

export function deleteGoal(goalId: string): Promise<void> {
  return checkOk(
    users.DELETE('/api/v1/goals/{goalId}', {
      params: { path: { goalId } },
      // The answer has no body, so there is no JSON to read
      parseAs: 'text',
    }),
  )
}

export type Recommendation = UserComponents['schemas']['RecommendationDto']
export type RecommendationsPage = UserComponents['schemas']['PageRecommendationDto']
export type RecommendationSummary = UserComponents['schemas']['RecommendationSummaryDto']

/** The recommendations a user received, newest first. */
export function getRecommendations(userId: string, page: number): Promise<RecommendationsPage> {
  return unwrap(
    users.GET('/api/v1/users/{userId}/recommendations', { params: { path: { userId }, query: { page } } }),
  )
}

export function getRecommendationSummary(userId: string): Promise<RecommendationSummary> {
  return unwrap(users.GET('/api/v1/users/{userId}/recommendations/summary', { params: { path: { userId } } }))
}

/** Writes the logged-in user's recommendation for this person, or changes the one they already wrote. */
export function saveRecommendation(userId: string, content: string, confirmedSkillIds: string[]): Promise<Recommendation> {
  return unwrap(
    users.PUT('/api/v1/users/{userId}/recommendations/mine', {
      params: { path: { userId } },
      body: { content, confirmedSkillIds },
    }),
  )
}

export function deleteRecommendation(userId: string, recommendationId: string): Promise<void> {
  return checkOk(
    users.DELETE('/api/v1/users/{userId}/recommendations/{recommendationId}', {
      params: { path: { userId, recommendationId } },
    }),
  )
}

export type RecommendationRequest = UserComponents['schemas']['RecommendationRequestDto']
export type RecommendationRequests = UserComponents['schemas']['RecommendationRequestsDto']

/** Asks this person to recommend the logged-in user and to confirm these skills. */
export function askForRecommendation(userId: string, message: string, skillIds: string[]): Promise<void> {
  return checkOk(
    users.PUT('/api/v1/users/{userId}/recommendation-request', {
      params: { path: { userId } },
      body: { message, skillIds },
    }),
  )
}

export function takeBackRecommendationRequest(userId: string): Promise<void> {
  return checkOk(users.DELETE('/api/v1/users/{userId}/recommendation-request', { params: { path: { userId } } }))
}

export function getOwnRecommendationRequests(): Promise<RecommendationRequests> {
  return unwrap(users.GET('/api/v1/users/me/recommendation-requests'))
}

export function declineRecommendationRequest(requestId: string, reason: string): Promise<void> {
  return checkOk(
    users.PUT('/api/v1/users/me/recommendation-requests/{requestId}/decline', {
      params: { path: { requestId } },
      body: { reason },
    }),
  )
}

export type MentorshipInfo = UserComponents['schemas']['MentorshipDto']
export type MentorshipRequest = UserComponents['schemas']['MentorshipRequestDto']
export type MentorshipRequests = UserComponents['schemas']['MentorshipRequestsDto']
export type MentorshipRole = 'mentors' | 'mentees'

/** For the messages and reasons of requests. The backend refuses longer ones. */
export const MAX_REQUEST_TEXT_LENGTH = 1000

/** The mentors and mentees of a user, and what the logged-in user asked them. */
export function getMentorship(userId: string): Promise<MentorshipInfo> {
  return unwrap(users.GET('/api/v1/users/{userId}/mentorship', { params: { path: { userId } } }))
}

export function askForMentorship(userId: string, message: string): Promise<void> {
  return checkOk(
    users.PUT('/api/v1/users/{userId}/mentorship/request', { params: { path: { userId } }, body: { message } }),
  )
}

export function takeBackMentorshipRequest(userId: string): Promise<void> {
  return checkOk(users.DELETE('/api/v1/users/{userId}/mentorship/request', { params: { path: { userId } } }))
}

export function getOwnMentorshipRequests(): Promise<MentorshipRequests> {
  return unwrap(users.GET('/api/v1/users/me/mentorship-requests'))
}

export function acceptMentorshipRequest(requestId: string): Promise<void> {
  return checkOk(
    users.PUT('/api/v1/users/me/mentorship-requests/{requestId}/accept', { params: { path: { requestId } } }),
  )
}

export function declineMentorshipRequest(requestId: string, reason: string): Promise<void> {
  return checkOk(
    users.PUT('/api/v1/users/me/mentorship-requests/{requestId}/decline', {
      params: { path: { requestId } },
      body: { reason },
    }),
  )
}

/** Ends it with one of your mentors or one of your mentees. */
export function endMentorship(role: MentorshipRole, userId: string): Promise<void> {
  return checkOk(
    role === 'mentors'
      ? users.DELETE('/api/v1/users/me/mentors/{mentorId}', { params: { path: { mentorId: userId } } })
      : users.DELETE('/api/v1/users/me/mentees/{menteeId}', { params: { path: { menteeId: userId } } }),
  )
}

type AlbumDto = PostComponents['schemas']['AlbumDto']
/** The backend always sends everything except the description. */
export type Album = Required<Omit<AlbumDto, 'description'>> & { description?: string | null }
export type AlbumValues = PostComponents['schemas']['SaveAlbumDto']

/** The albums of this author that the logged-in user may see, the newest first. */
export function getAlbums(authorId: string): Promise<Album[]> {
  return unwrap(posts.GET('/api/v1/albums', { params: { query: { authorId } } })) as Promise<Album[]>
}

export function getAlbum(albumId: number): Promise<Album> {
  return unwrap(posts.GET('/api/v1/albums/{albumId}', { params: { path: { albumId } } })) as Promise<Album>
}

export function getAlbumPosts(albumId: number): Promise<Post[]> {
  return unwrap(posts.GET('/api/v1/albums/{albumId}/posts', { params: { path: { albumId } } }))
}

export function createAlbum(values: AlbumValues): Promise<Album> {
  return unwrap(posts.POST('/api/v1/albums', { body: values })) as Promise<Album>
}

export function updateAlbum(albumId: number, values: AlbumValues): Promise<Album> {
  return unwrap(posts.PUT('/api/v1/albums/{albumId}', { params: { path: { albumId } }, body: values })) as Promise<Album>
}

/** The posts in it stay. */
export function deleteAlbum(albumId: number): Promise<void> {
  return checkOk(posts.DELETE('/api/v1/albums/{albumId}', { params: { path: { albumId } } }))
}

export function getOwnAlbumIdsWithPost(postId: number): Promise<number[]> {
  return unwrap(posts.GET('/api/v1/albums/mine/with-post/{postId}', { params: { path: { postId } } }))
}

/** Adds the post to the album or takes it out. */
export function setInAlbum(albumId: number, postId: number, isIn: boolean): Promise<void> {
  const params = { path: { albumId, postId } }
  return checkOk(
    isIn
      ? posts.PUT('/api/v1/albums/{albumId}/posts/{postId}', { params })
      : posts.DELETE('/api/v1/albums/{albumId}/posts/{postId}', { params }),
  )
}

export function pictureAddress(userId: string, pictureId: string, size: 'SMALL' | 'LARGE'): string {
  return `/api/v1/users/${userId}/pictures/${pictureId}?size=${size}`
}

export function saveOwnPicture(file: File): Promise<void> {
  return sendFile('PUT', '/api/v1/users/me/picture', file)
}

export function postPictureAddress(postId: number, pictureId: string, size: 'SMALL' | 'LARGE'): string {
  return `/api/v1/posts/${postId}/pictures/${pictureId}?size=${size}`
}

export function addPostPicture(postId: number, file: File): Promise<void> {
  return sendFile('POST', `/api/v1/posts/${postId}/pictures`, file)
}

export function deletePostPicture(postId: number, pictureId: string): Promise<void> {
  return checkOk(
    posts.DELETE('/api/v1/posts/{postId}/pictures/{pictureId}', { params: { path: { postId, pictureId } } }),
  )
}

/** Sends the file itself as the request body. */
async function sendFile(method: 'PUT' | 'POST', path: string, file: File): Promise<void> {
  const response = await options.fetch(
    new Request(options.baseUrl + path, {
      method,
      headers: { 'Content-Type': file.type },
      body: file,
    }),
  )
  if (!response.ok) {
    throw new ApiError(response.status, messageFrom(await response.json().catch(() => null), response.status))
  }
}

export function deleteOwnPicture(): Promise<void> {
  return checkOk(users.DELETE('/api/v1/users/me/picture'))
}

export type Notification = NotificationComponents['schemas']['NotificationDto']
export type NotificationsPage = NotificationComponents['schemas']['PageNotificationDto']

/** The logged-in user's notifications, newest first. */
export function getNotifications(page: number): Promise<NotificationsPage> {
  return unwrap(notifications.GET('/api/v1/notifications', { params: { query: { page } } }))
}

export async function getUnreadCount(): Promise<number> {
  const { count } = await unwrap(notifications.GET('/api/v1/notifications/unread-count'))
  return count ?? 0
}

/** Marks this notification and all older ones as read. */
export function markNotificationsRead(lastSeenId: number): Promise<void> {
  return checkOk(notifications.PUT('/api/v1/notifications/read', { params: { query: { lastSeenId } } }))
}

/** Only your own badges have a total and a goal. Without earnedAt, you don't have the badge yet. */
export type Badge = AchievementComponents['schemas']['EarnedBadgeDto'] &
  Partial<AchievementComponents['schemas']['BadgeProgressDto']>

export function getEarnedBadges(userId: string): Promise<Badge[]> {
  return unwrap(achievements.GET('/api/v1/achievements/users/{userId}', { params: { path: { userId } } }))
}

/** All badges with the logged-in user's progress. */
export function getOwnBadges(): Promise<Badge[]> {
  return unwrap(achievements.GET('/api/v1/achievements/mine'))
}
