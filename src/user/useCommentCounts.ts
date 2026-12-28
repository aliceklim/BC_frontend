import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { getCommentCounts } from '../api/client'

/** The number of comments on all posts of a page, loaded together. */
export function useCommentCounts(postIds: number[]) {
  const { data } = useQuery({
    queryKey: ['comment-counts', postIds],
    queryFn: () => getCommentCounts(postIds),
    enabled: postIds.length > 0,
    // Keeps the numbers in place while a longer list is loading
    placeholderData: keepPreviousData,
  })
  return (postId: number | undefined) => data?.find((item) => item.postId === postId)?.count
}
