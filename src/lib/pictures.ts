export const PICTURE_TYPES = ['image/jpeg', 'image/png']
const MAX_PICTURE_SIZE = 5 * 1024 * 1024
export const MAX_POST_PICTURES = 4

/** Says what is wrong with a file that someone wants to upload, or nothing when it looks fine. */
export function pictureProblem(file: File): string | undefined {
  if (!PICTURE_TYPES.includes(file.type)) return 'Choose a JPG or PNG picture.'
  if (file.size > MAX_PICTURE_SIZE) return 'A picture can be at most 5 MB.'
}
