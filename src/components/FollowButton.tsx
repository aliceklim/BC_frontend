import { useMutation, useQueryClient } from '@tanstack/react-query'
import { follow, unfollow, type User } from '../api/client'
import { fullName } from '../user/useUser'
import { useViewer } from '../user/viewer'
import { ErrorMessage } from './Status'

export function FollowButton({ user }: { user: User & { id: string } }) {
  const { viewerId } = useViewer()
  const queryClient = useQueryClient()
  const isFollowing = user.followerIds?.includes(viewerId) ?? false
  const { mutate, isPending, error } = useMutation({
    mutationFn: () => (isFollowing ? unfollow(user.id) : follow(user.id)),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['posts', 'feed', viewerId] })
      // Some albums are only for followers
      void queryClient.invalidateQueries({ queryKey: ['albums', 'author', user.id] })
      // Both profiles show follower numbers. The button stays disabled until they are up to date.
      return queryClient.invalidateQueries({ queryKey: ['user'] })
    },
  })
  const action = isFollowing ? 'Unfollow' : 'Follow'

  return (
    <div className="follow">
      <button
        type="button"
        className={isFollowing ? 'secondary' : undefined}
        aria-label={`${action} ${fullName(user)}`}
        disabled={isPending}
        onClick={() => mutate()}
      >
        {action}
      </button>
      {error && <ErrorMessage error={error} />}
    </div>
  )
}
