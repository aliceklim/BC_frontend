import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getDrafts, publishPost, type Post } from '../api/client'
import { formatDate } from '../lib/dates'
import { useViewer } from '../user/viewer'
import { OwnPostActions } from './OwnPostActions'
import { ErrorMessage, Loading } from './Status'

function Draft({ draft }: { draft: Post }) {
  const { viewerId } = useViewer()
  const queryClient = useQueryClient()
  const { mutate, isPending, error } = useMutation({
    mutationFn: () => publishPost(viewerId, draft.id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['posts'] }),
  })
  return (
    <li className="card">
      <OwnPostActions
        post={draft}
        actions={
          <button type="button" className="secondary" disabled={isPending} onClick={() => mutate()}>
            {isPending ? 'Publishing…' : 'Publish draft'}
          </button>
        }
      >
        <p className="content">{draft.content}</p>
        <span className="muted">Saved {formatDate(draft.createdAt)}</span>
        {error && <ErrorMessage error={error} />}
      </OwnPostActions>
    </li>
  )
}

/** The acting user's unpublished posts. Shows nothing when there are none. */
export function DraftList() {
  const { viewerId } = useViewer()
  const { data: drafts, error, isPending, refetch } = useQuery({
    queryKey: ['posts', 'drafts', viewerId],
    queryFn: () => getDrafts(viewerId),
  })
  if (!error && !isPending && drafts.length === 0) return null
  return (
    <section>
      <h2>Drafts</h2>
      {error && <ErrorMessage error={error} onRetry={() => void refetch()} />}
      {isPending && <Loading />}
      <ul className="list">
        {drafts?.map((draft) => (
          <Draft key={draft.id} draft={draft} />
        ))}
      </ul>
    </section>
  )
}
