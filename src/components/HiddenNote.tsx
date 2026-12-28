/** Tells authors why nobody else sees their text. */
export function HiddenNote({ kind }: { kind: 'post' | 'comment' | 'draft' }) {
  return (
    <p className="hidden-note">
      {kind === 'draft'
        ? 'This draft has a forbidden word. Edit it, or only you will see the post.'
        : `Only you can see this ${kind}, because it has a forbidden word. Edit it to show it to everyone.`}
    </p>
  )
}
