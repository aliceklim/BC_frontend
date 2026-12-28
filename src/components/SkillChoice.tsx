import type { User } from '../api/client'

type Props = { legend: string; skills: User['skills']; chosen: string[]; disabled?: boolean; onChange: (skillIds: string[]) => void }

/** Lets the user tick some of these skills. */
export function SkillChoice({ legend, skills = [], chosen, disabled, onChange }: Props) {
  if (skills.length === 0) return null
  return (
    <fieldset disabled={disabled}>
      <legend>{legend}</legend>
      {skills.map(
        ({ id, title }) =>
          id && (
            <label key={id}>
              <input
                type="checkbox"
                checked={chosen.includes(id)}
                onChange={({ target }) =>
                  onChange(target.checked ? [...chosen, id] : chosen.filter((other) => other !== id))
                }
              />{' '}
              {title}
            </label>
          ),
      )}
    </fieldset>
  )
}
