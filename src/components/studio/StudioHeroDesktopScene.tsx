import type { SeasonId } from '@/lib/seasons'

import { HERO_DESKTOP_HTML } from './StudioHeroHtml'

interface StudioHeroDesktopSceneProps {
  season: SeasonId
  className?: string
}

/**
 * Desktop cel-shaded studio illustration (`640×460`). Always wrapped in
 * `dir="ltr"` and `aria-hidden="true"` so architectural proportions never mirror
 * in RTL (`Principle II` & `contracts/studio-slots.md`).
 *
 * Step B2 (perf): SVG markup is pre-rendered via scripts/generate-studio-art-html.tsx
 * and embedded via dangerouslySetInnerHTML so ~110 decorative SVG nodes stay
 * out of the React Flight payload and hydration reconciliation.
 */
export default function StudioHeroDesktopScene({ season, className }: StudioHeroDesktopSceneProps) {
  return (
    <div
      dir="ltr"
      aria-hidden="true"
      data-studio-slot="hero-desktop"
      data-season-scene={season}
      className={className}
      dangerouslySetInnerHTML={{ __html: HERO_DESKTOP_HTML[season] }}
    />
  )
}
