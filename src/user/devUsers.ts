/** Users offered in the "Acting as" menu until the backend has real login. Set in .env.local. */
export const devUserIds: string[] = (import.meta.env.VITE_DEV_USER_IDS ?? '')
  .split(',')
  .map((id: string) => id.trim())
  .filter(Boolean)
