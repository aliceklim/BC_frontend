import { useState } from 'react'
import type { User } from '../api/client'
import { MAX_EXPERIENCE } from '../lib/profile'
import { plural } from '../lib/plural'
import { fullName } from '../user/useUser'
import { useViewer } from '../user/viewer'
import { Avatar } from './Avatar'
import { Badges } from './Badges'
import { FollowButton } from './FollowButton'
import { Goals } from './Goals'
import { Mentorship } from './Mentorship'
import { PictureForm } from './PictureForm'
import { ProfileForm } from './ProfileForm'
import { Recommendations } from './Recommendations'
import { Skills } from './Skills'

export function Profile({ user }: { user: User & { id: string } }) {
  const { viewerId } = useViewer()
  const [isEditing, setIsEditing] = useState(false)
  const isOwn = user.id === viewerId
  const place = [user.city, user.country?.title].filter(Boolean).join(', ')

  if (isEditing) return <ProfileForm user={user} onClose={() => setIsEditing(false)} />
  return (
    <section>
      <div className="profile-top">
        <Avatar user={user} size="large" />
        <div>
          <h1>{fullName(user)}</h1>
          <p className="muted">
            {plural(user.followerIds?.length ?? 0, 'follower')} · {user.followeeIds?.length ?? 0} following
          </p>
        </div>
      </div>
      {isOwn && <PictureForm user={user} />}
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

      <Badges userId={user.id} isOwn={isOwn} />
      <Skills user={user} isOwn={isOwn} />
      <Goals user={user} isOwn={isOwn} />
      <Mentorship user={user} isOwn={isOwn} />
      <Recommendations user={user} isOwn={isOwn} />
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
