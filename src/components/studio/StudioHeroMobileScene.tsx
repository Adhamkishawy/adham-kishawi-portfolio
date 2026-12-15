import type { SeasonId } from '@/lib/seasons'

import { HERO_MOBILE_HTML } from './StudioHeroHtml'

interface StudioHeroMobileSceneProps {
  season: SeasonId
  className?: string
}

/**
 * Compact portrait mobile studio composition (`360×190`). Consumes
 * pre-rendered static SVG markup from scripts/generate-studio-art-html.tsx to
 * eliminate decorative SVG hydration work.
 */
export default function StudioHeroMobileScene({ season, className }: StudioHeroMobileSceneProps) {
  return (
    <div
      dir="ltr"
      aria-hidden="true"
      data-studio-slot="hero-mobile"
      data-season-scene={season}
      className={className}
      dangerouslySetInnerHTML={{ __html: HERO_MOBILE_HTML[season] }}
    />
  )
}
