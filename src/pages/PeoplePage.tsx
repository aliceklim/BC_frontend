import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import { getPeople, MAX_SEARCH_LENGTH } from '../api/client'
import { Avatar } from '../components/Avatar'
import { ErrorMessage, Loading } from '../components/Status'
import { useDebounced } from '../lib/useDebounced'
import { fullName } from '../user/useUser'

export function PeoplePage() {
  // Kept in the address, so that the search is still there after going back from a profile
  const [params, setParams] = useSearchParams()
  const text = params.get('search') ?? ''
  const search = useDebounced(text.trim())
  const people = useInfiniteQuery({
    queryKey: ['people', search],
    queryFn: ({ pageParam }) => getPeople(search, pageParam),
    placeholderData: keepPreviousData,
    initialPageParam: 0,
    getNextPageParam: (lastPage, _pages, page) => (lastPage.last ? undefined : page + 1),
  })
  const users = people.data?.pages.flatMap((page) => page.content ?? []) ?? []

  return (
    <>
      <h1>People</h1>
      <form className="field" role="search" onSubmit={(event) => event.preventDefault()}>
        <label htmlFor="search">Search by name, city, country or skill</label>
        <input
          id="search"
          type="search"
          autoComplete="off"
          maxLength={MAX_SEARCH_LENGTH}
          value={text}
          onChange={({ target }) => setParams(target.value ? { search: target.value } : {}, { replace: true })}
        />
      </form>
      {people.isPending && <Loading />}
      <div role="status">
        {people.isSuccess && !people.isPlaceholderData && users.length === 0 && (
          <p className="status">{search ? `Nobody found for “${search}”.` : 'Nobody here yet.'}</p>
        )}
      </div>
      <ul className="list">
        {users.map((user) => (
          <li key={user.id}>
            <Link className="card person" to={`/users/${user.id}`}>
              <strong className="user-name">
                <Avatar user={user} />
                {fullName(user)}
              </strong>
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
