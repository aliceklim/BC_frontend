import { useState, type ReactNode } from 'react'
import { ViewerContext } from './viewer'

const STORAGE_KEY = 'viewerId'

export function ViewerProvider({ userIds, children }: { userIds: string[]; children: ReactNode }) {
  const [viewerId, setId] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEY)
    return saved && userIds.includes(saved) ? saved : userIds[0]
  })

  const setViewerId = (id: string) => {
    localStorage.setItem(STORAGE_KEY, id)
    setId(id)
  }

  return <ViewerContext value={{ viewerId, setViewerId }}>{children}</ViewerContext>
}
