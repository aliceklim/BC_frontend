import { useInfiniteQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { getPeople } from '../api/client'
import { ErrorMessage, Loading } from '../components/Status'
import { fullName } from '../user/useUser'

export function PeoplePage() {
  const people = useInfiniteQuery({
    queryKey: ['people'],
    queryFn: ({ pageParam }) => getPeople(pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage, _pages, page) => (lastPage.last ? undefined : page + 1),
  })
  const users = people.data?.pages.flatMap((page) => page.content ?? []) ?? []

  return (
    <>
      <h1>People</h1>
      <p className="muted">Choose someone to see their posts.</p>
      {people.isPending && <Loading />}
      <ul className="list">
        {users.map((user) => (
          <li key={user.id}>
            <Link className="card person" to={`/users/${user.id}`}>
              <strong>{fullName(user)}</strong>
              <span>{user.aboutMe}</span>
              <span className="muted">{[user.city, user.country?.title].filter(Boolean).join(', ')}</span>
            </Link>
          </li>
        ))}
      </ul>
      {people.error && (
        <ErrorMessage
          error={people.error}
          onRetry={() => void (people.isFetchNextPageError ? people.fetchNextPage() : people.refetch())}
        />
      )}
      {people.hasNextPage && !people.error && (
        <button
          type="button"
          className="secondary"
          disabled={people.isFetching}
          onClick={() => void people.fetchNextPage()}
        >
          {people.isFetchingNextPage ? 'Loading…' : 'Show more people'}
        </button>
      )}
    </>
  )
}
