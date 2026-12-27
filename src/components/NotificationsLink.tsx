import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { getUnreadCount } from '../api/client'

/** Link to the notifications with the number of new ones. Stays without a number when that can't be loaded. */
export function NotificationsLink() {
  const { data: count = 0 } = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: getUnreadCount,
    refetchInterval: 30_000,
  })

  return (
    <Link to="/notifications" aria-label={count > 0 ? `Notifications, ${count} new` : undefined}>
      Notifications
      {count > 0 && <span className="badge">{count > 99 ? '99+' : count}</span>}
    </Link>
  )
}
