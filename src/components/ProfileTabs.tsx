import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { getOwnMentorshipRequests, getOwnRecommendationRequests } from '../api/client'
import { PROFILE_TABS, type ProfileTab } from '../lib/profileTabs'

type Props = { userId: string; isOwn: boolean; current: ProfileTab }

/** Every tab has its own address, so links can open it and the back button works. */
export function ProfileTabs({ userId, isOwn, current }: Props) {
  const row = useRef<HTMLElement>(null)
  // On a phone the row is wider than the screen, so bring the open tab into view
  useEffect(() => {
    const open = row.current?.querySelector<HTMLElement>('[aria-current]')
    if (row.current && open) {
      row.current.scrollLeft = open.offsetLeft - (row.current.clientWidth - open.offsetWidth) / 2
    }
  }, [current])
  const mentorship = useQuery({
    queryKey: ['mentorship', 'requests'],
    queryFn: getOwnMentorshipRequests,
    enabled: isOwn,
  })
  const recommendations = useQuery({
    queryKey: ['recommendations', 'requests'],
    queryFn: getOwnRecommendationRequests,
    enabled: isOwn,
  })
  /** Requests that wait for an answer, only on your own profile. */
  const waiting: Partial<Record<ProfileTab, number>> = isOwn
    ? {
        mentorship: mentorship.data?.received?.length,
        recommendations: recommendations.data?.received?.length,
      }
    : {}

  return (
    <nav ref={row} className="tabs" aria-label="Profile">
      {(Object.keys(PROFILE_TABS) as ProfileTab[]).map((tab) => {
        const count = waiting[tab] ?? 0
        return (
          <Link
            key={tab}
            to={tab === 'posts' ? `/users/${userId}` : `/users/${userId}/${tab}`}
            aria-current={tab === current ? 'page' : undefined}
            aria-label={count > 0 ? `${PROFILE_TABS[tab]}, ${count} waiting for your answer` : undefined}
          >
            {PROFILE_TABS[tab]}
            {count > 0 && <span className="badge">{count}</span>}
          </Link>
        )
      })}
    </nav>
  )
}
