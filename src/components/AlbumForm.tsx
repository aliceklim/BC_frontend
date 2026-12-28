import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { createAlbum, updateAlbum, type Album } from '../api/client'
import { VISIBILITIES } from '../lib/albums'
import { Field } from './Field'
import { ErrorMessage } from './Status'

/** Creates an album, or changes the old one. */
export function AlbumForm({ old, onClose }: { old?: Album; onClose: () => void }) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [title, setTitle] = useState(old?.title ?? '')
  const [description, setDescription] = useState(old?.description ?? '')
  const [visibility, setVisibility] = useState<Album['visibility']>(old?.visibility ?? 'ALL_USERS')
  const { mutate, isPending, error } = useMutation({
    mutationFn: () => {
      const values = { title: title.trim(), description: description.trim(), visibility }
      return old ? updateAlbum(old.id, values) : createAlbum(values)
    },
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: ['albums'] })
      onClose()
      // A new album is empty, and its page is the place to add posts
      if (!old) void navigate(`/albums/${saved.id}`)
    },
  })
  const canSave = title.trim() !== '' && !isPending

  return (
    <form
      className="fields-form"
      onSubmit={(event) => {
        event.preventDefault()
        if (canSave) mutate()
      }}
    >
      <Field label="Album title" id="album-title">
        <input
          id="album-title"
          autoFocus
          maxLength={64}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </Field>
      <Field label="Description (optional)" id="album-description">
        <textarea
          id="album-description"
          rows={2}
          maxLength={4096}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </Field>
      <Field label="Who can see it" id="album-visibility">
        <select
          id="album-visibility"
          value={visibility}
          onChange={(event) => setVisibility(event.target.value as Album['visibility'])}
        >
          {Object.entries(VISIBILITIES).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      {error && <ErrorMessage error={error} />}
      <div className="actions">
        <button type="submit" disabled={!canSave}>
          {isPending ? 'Saving…' : 'Save album'}
        </button>
        <button type="button" className="secondary" disabled={isPending} onClick={onClose}>
          Cancel
        </button>
      </div>
    </form>
  )
}
