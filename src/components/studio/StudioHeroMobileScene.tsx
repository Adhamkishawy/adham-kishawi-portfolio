import BrushaStudioHeroScene from '@/components/ui/brusha-studio-hero-scene'
import type { AmbientEffectsLevel, SeasonId } from '@/lib/seasons'

interface StudioHeroMobileSceneProps {
  season: SeasonId
  ambientEffects?: AmbientEffectsLevel
  className?: string
}

/**
 * Dedicated compact panoramic studio scene for `< lg` mobile & tablet
 * viewports. Keeps all artwork unmirrored (`dir="ltr"`) and strictly separated
 * below the hero typography so H1, badge, and primary CTAs sit cleanly above
 * the fold.
 */
export default function StudioHeroMobileScene({
  season,
  ambientEffects = 'subtle',
  className,
}: StudioHeroMobileSceneProps) {
  return (
    <div
      dir="ltr"
      aria-hidden="true"
      data-studio-slot="hero-mobile"
      data-season-scene={season}
      className={className ? `relative w-full overflow-hidden ${className}` : 'relative w-full overflow-hidden'}
    >
      <BrushaStudioHeroScene variant="mobile" season={season} ambientEffects={ambientEffects} />
    </div>
  )
}
