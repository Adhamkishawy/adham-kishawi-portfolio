import type { AmbientEffectsLevel, SeasonId } from '@/lib/seasons'

import SeasonalFrostFrame from './SeasonalFrostFrame'

interface StudioHeroDesktopSceneProps {
  season: SeasonId
  ambientEffects?: AmbientEffectsLevel
  className?: string
}

/**
 * Desktop illustrated studio desk scene matching `concepts/concept-c-mascot-pop.png`
 * and switching seamlessly between Daylight (`#F7F3EC`) and Lamp-on (`#0F141F`)
 * via CSS. Wrapped in `SeasonalFrostFrame` so winter visitors see interactive
 * ice crystals that melt cleanly under the pointer. Always `dir="ltr"` and
 * `aria-hidden="true"` (`Principle II`).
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
      className={className ? `relative aspect-[4/3] w-full overflow-hidden ${className}` : 'relative aspect-[4/3] w-full overflow-hidden'}
    >
      <SeasonalFrostFrame
        season={season}
        ambientEffects={ambientEffects}
        coverage={0.22}
        blur={1.2}
        seed={7}
        sparkle={0.45}
        className="relative h-full w-full rounded-2xl"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/studio/hero-studio-day.jpg"
          alt=""
          width={1152}
          height={864}
          fetchPriority="high"
          decoding="sync"
          className="studio-day-only block h-full w-full select-none object-cover [mask-image:radial-gradient(ellipse_74%_72%_at_50%_50%,#000_44%,transparent_88%)] transition-opacity duration-300"
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/studio/hero-studio-night.jpg"
          alt=""
          width={1152}
          height={864}
          decoding="async"
          className="studio-night-only pointer-events-none absolute inset-0 block h-full w-full select-none object-cover [mask-image:radial-gradient(ellipse_74%_72%_at_50%_50%,#000_44%,transparent_88%)] transition-opacity duration-300"
        />
        {/* Subtle diegetic desk-lamp glow cone overlay (dim glass by day, warm amber halo by night). */}
        <div
          className="studio-lamp-glow pointer-events-none absolute top-[26%] start-[55%] h-[38%] w-[30%] rounded-full"
          style={{
            background:
              'radial-gradient(circle at 48% 35%, color-mix(in srgb, var(--lamp) 48%, transparent) 0%, color-mix(in srgb, var(--lamp) 14%, transparent) 45%, transparent 72%)',
          }}
        />
      </SeasonalFrostFrame>
    </div>
  )
}
