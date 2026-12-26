import { useQuery } from '@tanstack/react-query'
import { getUser, type User } from '../api/client'
import { useViewer } from './viewer'

export function useUser(userId: string) {
  const { viewerId } = useViewer()
  return useQuery({
    queryKey: ['user', userId],
    queryFn: () => getUser(viewerId, userId),
    staleTime: 60_000,
  })
}

export function fullName(user: User): string {
  return [user.name, user.surname].filter(Boolean).join(' ') || 'Unnamed user'
}
