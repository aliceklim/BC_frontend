import { useState } from 'react'
import { pictureAddress, type User } from '../api/client'

type Props = { user?: User; size?: 'small' | 'large' }

/** The user's picture, or their initials. The name is always next to it, so screen readers skip it. */
export function Avatar({ user, size = 'small' }: Props) {
  const [failedId, setFailedId] = useState<string>()

  if (user?.id && user.pictureId && user.pictureId !== failedId) {
    return (
      <img
        className={`avatar ${size}`}
        src={pictureAddress(user.id, user.pictureId, size === 'large' ? 'LARGE' : 'SMALL')}
        alt=""
        onError={() => setFailedId(user.pictureId)}
      />
    )
  }
  return (
    <span className={`avatar ${size}`} style={{ background: colour(user?.id) }} aria-hidden="true">
      {initials(user)}
    </span>
  )
}

function initials(user?: User): string {
  // Array.from keeps letters together that take two characters, such as emoji
  return [user?.name, user?.surname].map((name) => Array.from(name?.trim() ?? '')[0] ?? '').join('').toUpperCase()
}

/** Always the same colour for the same person, and dark enough for white letters. */
function colour(id = ''): string {
  const sum = Array.from(id).reduce((total, letter) => (total * 31 + letter.charCodeAt(0)) % 360, 0)
  return `hsl(${sum} 55% 28%)`
}
