import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, type ReactNode } from 'react'
import { Link } from 'react-router'
import { getNotifications, markNotificationsRead, type Notification } from '../api/client'
import { ErrorMessage, Loading } from '../components/Status'
import { UserName } from '../components/UserName'
import { formatDate } from '../lib/dates'
import { useViewer } from '../user/viewer'

export function NotificationsPage() {
  const queryClient = useQueryClient()
  const list = useInfiniteQuery({
    queryKey: ['notifications', 'list'],
    queryFn: ({ pageParam }) => getNotifications(pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage, _pages, page) => (lastPage.last ? undefined : page + 1),
    refetchInterval: 30_000,
  })
  const notifications = list.data?.pages.flatMap((page) => page.content ?? []) ?? []

  const { mutate: markRead } = useMutation({
    mutationFn: markNotificationsRead,
    // Only the counter, so "New" stays visible until the list is loaded again
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications', 'unread-count'] }),
  })
  // Everything older than a read notification is read too, so the newest one says enough
  const newest = notifications[0]
  const newestUnreadId = newest && !newest.read ? newest.id : undefined
  useEffect(() => {
    if (newestUnreadId !== undefined) markRead(newestUnreadId)
  }, [newestUnreadId, markRead])

  return (
    <>
      <h1>Notifications</h1>
      {list.isPending && <Loading />}
      {list.isSuccess && notifications.length === 0 && (
        <p className="status">Nothing yet. You will see here when someone likes, comments, follows or recommends.</p>
      )}
      <ul className="list">
        {notifications.map((notification) => (
          <li key={notification.id} className="comment">
            <Item notification={notification} />
          </li>
        ))}
      </ul>
      {list.error && (
        <ErrorMessage
          error={list.error}
          onRetry={() => void (list.isFetchNextPageError ? list.fetchNextPage() : list.refetch())}
        />
      )}
      {list.hasNextPage && !list.error && (
        <button
          type="button"
          className="secondary"
          disabled={list.isFetching}
          onClick={() => void list.fetchNextPage()}
        >
          {list.isFetchingNextPage ? 'Loading…' : 'Show older notifications'}
        </button>
      )}
    </>
  )
}

function Item({ notification }: { notification: Notification }) {
  const { actorId, createdAt, read } = notification
  return (
    <>
      <p>
        {actorId && <UserName userId={actorId} />} <WhatHappened notification={notification} />
      </p>
      <span className="muted">
        {!read && <strong className="new">New</strong>} {formatDate(createdAt)}
      </span>
    </>
  )
}

function WhatHappened({ notification: { type, postId, badgeTitle, albumId, albumTitle } }: { notification: Notification }): ReactNode {
  const { viewerId } = useViewer()
  const post = `/posts/${postId}`
  switch (type) {
    case 'POST_LIKED':
      return (
        <>
          liked <Link to={post}>your post</Link>
        </>
      )
    case 'COMMENT_LIKED':
      return (
        <>
          liked <Link to={post}>your comment</Link>
        </>
      )
    case 'ALBUM_LIKED':
      return (
        <>
          liked your album <Link to={`/albums/${albumId}`}>{albumTitle}</Link>
        </>
      )
    case 'POST_COMMENTED':
      return (
        <>
          commented on <Link to={post}>your post</Link>
        </>
      )
    case 'RECOMMENDED':
      return (
        <>
          wrote <Link to={`/users/${viewerId}/recommendations`}>a recommendation</Link> for you
        </>
      )
    case 'FOLLOWED':
      return 'started following you'
    case 'RECOMMENDATION_REQUESTED':
      return (
        <>
          asked you for a recommendation. <Link to={`/users/${viewerId}/recommendations`}>See your requests</Link>
        </>
      )
    case 'RECOMMENDATION_DECLINED':
      return (
        <>
          declined <Link to={`/users/${viewerId}/recommendations`}>your request for a recommendation</Link>
        </>
      )
    case 'MENTORSHIP_REQUESTED':
      return (
        <>
          asked you to be their mentor. <Link to={`/users/${viewerId}/mentorship`}>See your requests</Link>
        </>
      )
    case 'MENTORSHIP_ACCEPTED':
      return 'accepted your request and is now your mentor'
    case 'MENTORSHIP_DECLINED':
      return (
        <>
          declined <Link to={`/users/${viewerId}/mentorship`}>your mentorship request</Link>
        </>
      )
    case 'BADGE_EARNED':
      return (
        <>
          You earned the badge <Link to={`/users/${viewerId}/badges`}>{badgeTitle}</Link>
        </>
      )
  }
}
