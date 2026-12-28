import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { deleteRecommendation, getRecommendations, type Recommendation, type User } from '../api/client'
import { formatDate } from '../lib/dates'
import { useRecommendationSummary } from '../user/useRecommendationSummary'
import { useViewer } from '../user/viewer'
import { DeleteQuestion } from './OwnTextActions'
import { RecommendationForm } from './RecommendationForm'
import { AskForRecommendation, OwnRecommendationRequests } from './RecommendationRequests'
import { ErrorMessage, Loading } from './Status'
import { UserName } from './UserName'

type Person = User & { id: string }

/** What other people wrote about this person. */
export function Recommendations({ user, isOwn }: { user: Person; isOwn: boolean }) {
  const [isWriting, setIsWriting] = useState(false)
  const summary = useRecommendationSummary(user.id)
  const list = useInfiniteQuery({
    queryKey: ['recommendations', user.id, 'list'],
    queryFn: ({ pageParam }) => getRecommendations(user.id, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage, _pages, page) => (lastPage.last ? undefined : page + 1),
  })
  const recommendations = list.data?.pages.flatMap((page) => page.content ?? []) ?? []
  const failed = list.error ? list : summary

  return (
    <>
      <h2>Recommendations</h2>
      {isOwn && <OwnRecommendationRequests />}
      {list.isPending && <Loading />}
      {list.isSuccess && recommendations.length === 0 && <p className="status">No recommendations yet.</p>}
      <ul className="list">
        {recommendations.map((recommendation) => (
          <li key={recommendation.id} className="comment">
            <Item user={user} recommendation={recommendation} />
          </li>
        ))}
      </ul>
      {failed.error && <ErrorMessage error={failed.error} onRetry={() => void failed.refetch()} />}
      <div className="actions">
        {list.hasNextPage && !list.error && (
          <button
            type="button"
            className="secondary"
            disabled={list.isFetching}
            onClick={() => void list.fetchNextPage()}
          >
            {list.isFetchingNextPage ? 'Loading…' : 'Show more recommendations'}
          </button>
        )}
        {!isOwn && !isWriting && summary.data?.writtenByMe === false && (
          <button type="button" className="secondary" onClick={() => setIsWriting(true)}>
            Write a recommendation
          </button>
        )}
      </div>
      {isWriting && <RecommendationForm user={user} onClose={() => setIsWriting(false)} />}
      {!isOwn && summary.data && <AskForRecommendation user={user} summary={summary.data} />}
    </>
  )
}

function Item({ user, recommendation }: { user: Person; recommendation: Recommendation }) {
  const { viewerId } = useViewer()
  const queryClient = useQueryClient()
  const [mode, setMode] = useState<'view' | 'edit' | 'delete'>('view')
  const backToView = () => setMode('view')
  const { id, authorId, content, createdAt, confirmedSkillIds } = recommendation
  const isAuthor = authorId === viewerId
  const skills = user.skills?.filter((skill) => skill.id && confirmedSkillIds?.includes(skill.id)) ?? []

  return (
    <>
      <span className="muted">
        {authorId && <UserName userId={authorId} />} · {formatDate(createdAt)}
      </span>
      {mode === 'edit' ? (
        <RecommendationForm user={user} old={recommendation} onClose={backToView} />
      ) : (
        <>
          <p className="content">{content}</p>
          {skills.length > 0 && (
            <p className="muted">Confirmed skills: {skills.map((skill) => skill.title).join(', ')}</p>
          )}
        </>
      )}
      {mode === 'delete' && id && (
        <DeleteQuestion
          kind="recommendation"
          onDelete={async () => {
            await deleteRecommendation(user.id, id)
            await queryClient.invalidateQueries({ queryKey: ['recommendations', user.id] })
          }}
          onClose={backToView}
        />
      )}
      {/* The receiver can delete it too, so that nobody is stuck with an unkind text */}
      {mode === 'view' && (isAuthor || user.id === viewerId) && (
        <div className="actions">
          {isAuthor && (
            <button type="button" className="secondary" aria-label="Edit your recommendation" onClick={() => setMode('edit')}>
              Edit
            </button>
          )}
          <button
            type="button"
            className="secondary"
            aria-label={`Delete recommendation: ${content}`}
            onClick={() => setMode('delete')}
          >
            Delete
          </button>
        </div>
      )}
    </>
  )
}
