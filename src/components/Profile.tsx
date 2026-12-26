import { useState } from 'react'
import type { User } from '../api/client'
import { plural } from '../lib/plural'
import { fullName } from '../user/useUser'
import { useViewer } from '../user/viewer'
import { FollowButton } from './FollowButton'
import { MAX_EXPERIENCE, ProfileForm } from './ProfileForm'

export function Profile({ user }: { user: User & { id: string } }) {
  const { viewerId } = useViewer()
  const [isEditing, setIsEditing] = useState(false)
  const isOwn = user.id === viewerId
  const place = [user.city, user.country?.title].filter(Boolean).join(', ')
  const skills = user.skills ?? []
  const goals = user.goals ?? []

  if (isEditing) return <ProfileForm user={user} onClose={() => setIsEditing(false)} />
  return (
    <section>
      <h1>{fullName(user)}</h1>
      <p className="muted">
        {plural(user.followerIds?.length ?? 0, 'follower')} · {user.followeeIds?.length ?? 0} following
      </p>
      {user.aboutMe && <p className="content about">{user.aboutMe}</p>}
      <dl className="facts">
        {place && <Fact name="Location" value={place} />}
        {user.experience != null && <Fact name="Experience" value={`${user.experience} of ${MAX_EXPERIENCE}`} />}
        {isOwn && user.email && <Fact name="Email" value={user.email} />}
        {isOwn && user.phone && <Fact name="Phone" value={user.phone} />}
      </dl>
      {isOwn ? (
        <button type="button" className="secondary" onClick={() => setIsEditing(true)}>
          Edit profile
        </button>
      ) : (
        <FollowButton user={user} />
      )}

      {skills.length > 0 && (
        <>
          <h2>Skills</h2>
          <ul className="tags">
            {skills.map((skill) => (
              <li key={skill.id}>{skill.title}</li>
            ))}
          </ul>
        </>
      )}
      {goals.length > 0 && (
        <>
          <h2>Goals</h2>
          <ul className="list">
            {goals.map((goal) => (
              <li key={goal.id} className="card">
                <strong>{goal.title}</strong>
                {goal.description && <p className="content">{goal.description}</p>}
                <span className="muted">{goal.status === 'COMPLETED' ? 'Completed' : 'In progress'}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

function Fact({ name, value }: { name: string; value: string }) {
  return (
    <div>
      <dt>{name}</dt>
      <dd>{value}</dd>
    </div>
  )
}
