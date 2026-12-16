import BrushaStudioHeroScene from '@/components/ui/brusha-studio-hero-scene'
import type { AmbientEffectsLevel, SeasonId } from '@/lib/seasons'

interface StudioHeroDesktopSceneProps {
  season: SeasonId
  ambientEffects?: AmbientEffectsLevel
  className?: string
}

/**
 * Desktop hero studio illustration (Brusha layered art + Adham's Concept-C
 * figure) with the calm morning-light entrance and ambient life described in
 * BrushaStudioHeroScene. Always `dir="ltr"` and `aria-hidden="true"`.
 */
export default function StudioHeroDesktopScene({
  season,
  ambientEffects = 'subtle',
  className,
}: StudioHeroDesktopSceneProps) {
  return (
    <div
      dir="ltr"
      aria-hidden="true"
      data-studio-slot="hero-desktop"
      data-season-scene={season}
      className={className ? `relative w-full overflow-hidden ${className}` : 'relative w-full overflow-hidden'}
    >
      <BrushaStudioHeroScene variant="desktop" season={season} ambientEffects={ambientEffects} />
    </div>
  )
}
