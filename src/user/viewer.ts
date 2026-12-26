import { createContext, useContext } from 'react'

export type Viewer = { viewerId: string; setViewerId: (id: string) => void }

export const ViewerContext = createContext<Viewer | null>(null)

/** The user the app is currently acting as. */
export function useViewer(): Viewer {
  const viewer = useContext(ViewerContext)
  if (!viewer) throw new Error('useViewer must be used inside ViewerProvider')
  return viewer
}
