import { useMutation, useQueryClient } from '@tanstack/react-query'

/** Changes something, then loads everything of this kind again, for example all "mentorship" data. */
export function useChange(kind: string, change: (text: string) => Promise<void>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: change,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [kind] }),
  })
}
