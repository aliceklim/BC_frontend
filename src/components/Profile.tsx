import type { User } from '../api/client'
import { MAX_EXPERIENCE } from '../lib/profile'
import { plural } from '../lib/plural'
import { fullName } from '../user/useUser'
import { Avatar } from './Avatar'
import { FollowButton } from './FollowButton'

type Props = { user: User & { id: string }; isOwn: boolean; onEdit: () => void }

/** Who this person is. Stays above the tabs. */
export function Profile({ user, isOwn, onEdit }: Props) {
  const place = [user.city, user.country?.title].filter(Boolean).join(', ')

  return (
    <section>
      <div className="profile-top">
        <Avatar user={user} size="large" />
        <div className="profile-name">
          <h1>{fullName(user)}</h1>
          <p className="muted">
            {plural(user.followerIds?.length ?? 0, 'follower')} · {user.followeeIds?.length ?? 0} following
          </p>
        </div>
        {isOwn ? (
          <button type="button" className="secondary" onClick={onEdit}>
            Edit profile
          </button>
        ) : (
          <FollowButton user={user} />
        )}
      </div>
      {user.aboutMe && <p className="content about">{user.aboutMe}</p>}
      <dl className="facts">
        {place && <Fact name="Location" value={place} />}
        {user.experience != null && <Fact name="Experience" value={`${user.experience} of ${MAX_EXPERIENCE}`} />}
        {isOwn && user.email && <Fact name="Email" value={user.email} />}
        {isOwn && user.phone && <Fact name="Phone" value={user.phone} />}
      </dl>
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
