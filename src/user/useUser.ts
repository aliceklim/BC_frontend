import { useQuery } from '@tanstack/react-query'
import { getUser, type User } from '../api/client'

export function useUser(userId: string) {
  return useQuery({
    queryKey: ['user', userId],
    queryFn: () => getUser(userId),
    staleTime: 60_000,
  })
}

export function fullName(user: User): string {
  return [user.name, user.surname].filter(Boolean).join(' ') || 'Unnamed user'
}
