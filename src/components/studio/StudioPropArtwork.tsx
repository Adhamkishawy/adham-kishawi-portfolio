import type { StudioPropSlotId } from '@/lib/studio-assets'

import { PROP_ARTWORK_HTML } from './StudioPropArtworkHtml'

interface StudioPropArtworkProps {
  slot: StudioPropSlotId
  /**
   * Extra wrapper classes (width, margins). Widths are not composable in
   * Tailwind (generated-CSS order wins, not class-attribute order), so a
   * caller that passes a width owns the full sizing; the default is `w-24`.
   */
  className?: string
}

/**
 * T021 (US2): one reusable cel-shaded section prop ornament. Pre-rendered via
 * scripts/generate-studio-art-html.tsx and embedded with dangerouslySetInnerHTML
 * so section prop SVGs stay out of React Flight / hydration while keeping the
 * exact DOM (`dir="ltr"`, `aria-hidden="true"`, `.studio-prop-ornament` +
 * `.print-hidden`, `data-studio-slot`).
 */
export default function StudioPropArtwork({ slot, className }: StudioPropArtworkProps) {
  return (
    <div
      dir="ltr"
      aria-hidden="true"
      data-studio-slot={slot}
      className={
        className ? `studio-prop-ornament print-hidden ${className}` : 'studio-prop-ornament print-hidden w-24'
      }
      dangerouslySetInnerHTML={{ __html: PROP_ARTWORK_HTML[slot] }}
    />
  )
}
