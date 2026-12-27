import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { ApiError } from '../api/client'

export function createQueryClient({ retry = true } = {}): QueryClient {
  // When the login has expired, the app goes back to the start page
  const onError = (error: Error) => {
    if (error instanceof ApiError && error.status === 401) client.setQueryData(['me'], null)
  }
  const client = new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      queries: {
        // Asking again only helps when the backend had a problem, not when it refused the request
        retry: (failures, error) => retry && failures < 1 && !(error instanceof ApiError && error.status < 500),
      },
    },
  })
  return client
}
