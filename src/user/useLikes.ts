import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { getLikes, type LikeKind } from '../api/client'

/** The likes of all posts, comments or albums on a page, loaded together. */
export function useLikes(kind: LikeKind, ids: number[]) {
  const { data, error, refetch } = useQuery({
    queryKey: ['likes', kind, ids],
    queryFn: () => getLikes(kind, ids),
    enabled: ids.length > 0,
    // Keeps the buttons in place while a longer list is loading
    placeholderData: keepPreviousData,
  })
  return { error, refetch, likesOf: (id: number | undefined) => data?.find((likes) => likes.id === id) }
}
