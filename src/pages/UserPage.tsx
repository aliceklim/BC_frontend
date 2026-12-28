import { useState } from 'react'
import { useParams } from 'react-router'
import type { User } from '../api/client'
import { Albums } from '../components/Albums'
import { Avatar } from '../components/Avatar'
import { Badges } from '../components/Badges'
import { Goals } from '../components/Goals'
import { Mentorship } from '../components/Mentorship'
import { PictureForm } from '../components/PictureForm'
import { Profile } from '../components/Profile'
import { ProfileForm } from '../components/ProfileForm'
import { ProfilePosts } from '../components/ProfilePosts'
import { ProfileTabs } from '../components/ProfileTabs'
import { Recommendations } from '../components/Recommendations'
import { Skills } from '../components/Skills'
import { ErrorMessage, Loading } from '../components/Status'
import { isProfileTab, PROFILE_TABS, type ProfileTab } from '../lib/profileTabs'
import { useUser } from '../user/useUser'
import { useViewer } from '../user/viewer'

type Person = User & { id: string }

export function UserPage() {
  const { userId = '', tab = 'posts' } = useParams()
  const { viewerId } = useViewer()
  const user = useUser(userId)

  if (user.error) return <ErrorMessage error={user.error} onRetry={() => void user.refetch()} />
  if (!user.data) return <Loading />
  return (
    // The key clears unsent text and old messages when another profile opens
    <UserProfile
      key={`${viewerId}-${userId}`}
      user={{ ...user.data, id: userId }}
      isOwn={userId === viewerId}
      tab={isProfileTab(tab) ? tab : 'posts'}
    />
  )
}

function UserProfile({ user, isOwn, tab }: { user: Person; isOwn: boolean; tab: ProfileTab }) {
  const [isEditing, setIsEditing] = useState(false)

  if (isEditing) {
    return (
      <>
        <h1>Edit profile</h1>
        <div className="profile-top">
          <Avatar user={user} size="large" />
          <PictureForm user={user} />
        </div>
        <ProfileForm user={user} onClose={() => setIsEditing(false)} />
      </>
    )
  }
  return (
    <>
      <Profile user={user} isOwn={isOwn} onEdit={() => setIsEditing(true)} />
      <ProfileTabs userId={user.id} isOwn={isOwn} current={tab} />
      {/* The posts have visible headings of their own */}
      {tab !== 'posts' && <h2 className="visually-hidden">{PROFILE_TABS[tab]}</h2>}
      <TabContent user={user} isOwn={isOwn} tab={tab} />
    </>
  )
}

function TabContent({ user, isOwn, tab }: { user: Person; isOwn: boolean; tab: ProfileTab }) {
  switch (tab) {
    case 'posts':
      return <ProfilePosts userId={user.id} isOwn={isOwn} />
    case 'albums':
      return <Albums userId={user.id} isOwn={isOwn} />
    case 'skills':
      return <Skills user={user} isOwn={isOwn} />
    case 'goals':
      return <Goals user={user} isOwn={isOwn} />
    case 'badges':
      return <Badges userId={user.id} isOwn={isOwn} />
    case 'mentorship':
      return <Mentorship user={user} isOwn={isOwn} />
    case 'recommendations':
      return <Recommendations user={user} isOwn={isOwn} />
  }
}
