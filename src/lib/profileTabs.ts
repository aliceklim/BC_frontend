/** The tabs of a profile in their order, by the last part of their address. */
export const PROFILE_TABS = {
  posts: 'Posts',
  albums: 'Albums',
  skills: 'Skills',
  goals: 'Goals',
  badges: 'Badges',
  mentorship: 'Mentorship',
  recommendations: 'Recommendations',
}

export type ProfileTab = keyof typeof PROFILE_TABS

export const isProfileTab = (value: string): value is ProfileTab => Object.hasOwn(PROFILE_TABS, value)
