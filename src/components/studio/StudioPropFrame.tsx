import type { ReactNode } from 'react'

import { resolveStudioSlot, type PerchId, type StudioPropSlotId } from '@/lib/studio-assets'

import StudioPropArtwork from './StudioPropArtwork'

type StudioPropFrameAs = 'section' | 'div' | 'article' | 'li'

interface StudioPropFrameProps {
  /**
   * Decorative slot whose ornament marks this surface. Omit it for a plain
   * semantic wrapper (e.g. a section whose perch lives deeper, on a card).
   */
  slot?: StudioPropSlotId
  /** Perch override; defaults to the slot's canonical perch from the manifest. */
  perchId?: PerchId
  /** Semantic element to render (default `section`) — keeps landmarks intact. */
  as?: StudioPropFrameAs
  id?: string
  'aria-labelledby'?: string
  /** Opt into the 005 panel + reveal treatment (contracts/room-dom.md §3). */
  'data-reveal'?: boolean
  className?: string
  /** Classes for the ornament wrapper (defaults to the `w-24` marker size). */
  ornamentClassName?: string
  children: ReactNode
}

/**
 * T022 (US2): the generic, content-agnostic frame behind every populated
 * portfolio section. It renders the semantic element itself (`as`, default
 * `section`) so framed surfaces stay direct children of `<main>` — never an
 * extra wrapping `<div>` around a `<section>` — emits the canonical
 * `data-perch` anchor for the Feature-005 mascot runtime (FR-008), and places
 * the slot's ornament in normal flow above the content: fixed width + inline
 * SVG means the space is reserved server-side (zero CLS) and can never
 * collide with headings or buttons at any viewport. Pure Server Component.
 */
export default function StudioPropFrame({
  slot,
  perchId,
  as = 'section',
  id,
  'aria-labelledby': labelledBy,
  'data-reveal': reveal,
  className,
  ornamentClassName,
  children,
}: StudioPropFrameProps) {
  const resolvedPerch = perchId ?? (slot ? resolveStudioSlot(slot).perchId : undefined)

  const content = (
    <>
      {slot ? <StudioPropArtwork slot={slot} className={ornamentClassName ?? 'mb-4 w-24'} /> : null}
      {children}
    </>
  )

  // Explicit branches (not a dynamic `Element`) so TypeScript keeps each
  // element's exact intrinsic typing.
  if (as === 'section') {
    return (
      <section id={id} aria-labelledby={labelledBy} data-perch={resolvedPerch} data-reveal={reveal ? '' : undefined} className={className}>
        {content}
      </section>
    )
  }
  if (as === 'article') {
    return (
      <article id={id} aria-labelledby={labelledBy} data-perch={resolvedPerch} data-reveal={reveal ? '' : undefined} className={className}>
        {content}
      </article>
    )
  }
  if (as === 'li') {
    return (
      <li id={id} aria-labelledby={labelledBy} data-perch={resolvedPerch} data-reveal={reveal ? '' : undefined} className={className}>
        {content}
      </li>
    )
  }
  return (
    <div id={id} aria-labelledby={labelledBy} data-perch={resolvedPerch} data-reveal={reveal ? '' : undefined} className={className}>
      {content}
    </div>
  )
}
