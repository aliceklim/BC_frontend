import { useQuery } from '@tanstack/react-query'
import { getRecommendationSummary } from '../api/client'

/** Whether the logged-in user recommended this person, and how many people confirmed each skill. */
export function useRecommendationSummary(userId: string) {
  return useQuery({
    queryKey: ['recommendations', userId, 'summary'],
    queryFn: () => getRecommendationSummary(userId),
  })
}
