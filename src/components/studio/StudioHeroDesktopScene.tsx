import BrushaStudioHeroScene from '@/components/ui/brusha-studio-hero-scene'
import type { AmbientEffectsLevel, SeasonId } from '@/lib/seasons'

interface StudioHeroDesktopSceneProps {
  season: SeasonId
  ambientEffects?: AmbientEffectsLevel
  className?: string
}

/**
 * Full-width panoramic living studio illustration (`1424:457`, Brusha
 * architecture) featuring Adham's Concept-C character, cursor-tracking
 * sun/moon eyes, swaying studio plants, steaming coffee mug, animated monitor,
 * and winter frost crystals. Always `dir="ltr"` and `aria-hidden="true"`.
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
