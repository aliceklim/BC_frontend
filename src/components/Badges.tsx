import { useQuery } from '@tanstack/react-query'
import { getEarnedBadges, getOwnBadges, type Badge } from '../api/client'
import { formatDay } from '../lib/dates'
import { ErrorMessage, Loading } from './Status'

/** Earned badges. On your own profile also the ones you can still earn, because only you can see your progress. */
export function Badges({ userId, isOwn }: { userId: string; isOwn: boolean }) {
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ['badges', userId, isOwn],
    queryFn: () => (isOwn ? getOwnBadges() : getEarnedBadges(userId)),
  })
  // Earned ones first, otherwise in the order of the backend
  const badges = data && [...data].sort((a, b) => Number(!a.earnedAt) - Number(!b.earnedAt))

  return (
    <>
      <h2>Badges</h2>
      {isPending && <Loading />}
      {error && <ErrorMessage error={error} onRetry={() => void refetch()} />}
      {badges?.length === 0 && <p className="status">No badges yet.</p>}
      <ul className="badges">
        {badges?.map((badge) => (
          <li key={badge.badge} className={badge.earnedAt ? 'card' : 'card locked'}>
            <strong>{badge.title}</strong>
            <span className="muted">{badge.description}</span>
            {badge.earnedAt ? <span className="muted">Earned {formatDay(badge.earnedAt)}</span> : <Progress badge={badge} />}
          </li>
        ))}
      </ul>
    </>
  )
}

function Progress({ badge: { title, total = 0, goal = 1 } }: { badge: Badge }) {
  return (
    <span className="muted">
      <progress value={total} max={goal} aria-label={`Progress for ${title}`} /> {total} of {goal}
    </span>
  )
}
