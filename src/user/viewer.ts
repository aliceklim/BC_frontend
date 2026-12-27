import { createContext, useContext } from 'react'

export type Viewer = { viewerId: string }

export const ViewerContext = createContext<Viewer | null>(null)

/** The logged-in user. */
export function useViewer(): Viewer {
  const viewer = useContext(ViewerContext)
  if (!viewer) throw new Error('useViewer must be used inside ViewerContext')
  return viewer
}
