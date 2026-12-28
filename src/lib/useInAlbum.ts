import { useMutation, useQueryClient } from '@tanstack/react-query'
import { setInAlbum } from '../api/client'

type Change = { albumId: number; postId: number; isIn: boolean }

/** Adds a post to an album or takes it out. Stays pending until the lists are up to date. */
export function useInAlbum() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ albumId, postId, isIn }: Change) => setInAlbum(albumId, postId, isIn),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['albums'] }),
        queryClient.invalidateQueries({ queryKey: ['posts', 'album'] }),
      ]),
  })
}
