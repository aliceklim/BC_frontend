import type { Album } from '../api/client'

export const VISIBILITIES: Record<Album['visibility'], string> = {
  ALL_USERS: 'Everyone',
  ONLY_SUBSCRIBERS: 'Only my followers',
  ONLY_AUTHOR: 'Only me',
}
