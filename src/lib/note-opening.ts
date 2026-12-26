/** A pinned note holds about this many letters without looking crowded. */
const ROOM = 110

/**
 * What a pinned note says: the opening of a longer text, always a whole
 * thought (never "test them with a…"). The rest is on the unfolded note.
 * It ends at the first dash or sentence; a longer one ends at its last comma
 * that still fits.
 */
export function noteOpening(text: string): string {
  const whole = text.trim()
  const first = whole.split(/\s+[—–]\s+|(?<=[.!?؟])\s+/)[0]
  let opening = first
  if (first.length > ROOM) {
    const comma = Math.max(first.lastIndexOf(',', ROOM), first.lastIndexOf('،', ROOM))
    if (comma > ROOM / 3) opening = first.slice(0, comma)
  }
  return /[.!?؟…]$/.test(opening) ? opening : `${opening}.`
}
