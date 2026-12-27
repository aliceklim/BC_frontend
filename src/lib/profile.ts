/** The backend accepts experience from 0 to 5. */
export const MAX_EXPERIENCE = 5

/** What the inputs hold, so everything is text. */
export type ProfileValues = { name: string; surname: string; aboutMe: string; city: string; experience: string }

export function isComplete(values: ProfileValues): boolean {
  return Boolean(values.name.trim() && values.surname.trim() && values.city.trim())
}

export function toProfile(values: ProfileValues) {
  return {
    name: values.name.trim(),
    surname: values.surname.trim(),
    aboutMe: values.aboutMe.trim(),
    city: values.city.trim(),
    experience: values.experience === '' ? undefined : Number(values.experience),
  }
}
