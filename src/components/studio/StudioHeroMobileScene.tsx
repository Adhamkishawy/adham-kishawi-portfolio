import type { AmbientEffectsLevel, SeasonId } from '@/lib/seasons'

import SeasonalFrostFrame from './SeasonalFrostFrame'

interface StudioHeroMobileSceneProps {
  season: SeasonId
  ambientEffects?: AmbientEffectsLevel
  className?: string
}

/**
 * Compact mobile studio desk artwork (`4:3` vignette). Consumes the same
 * Daylight/Lamp-on illustrated studio desk scenes with Winter FrostGlass framing
 * and zero decorative SVG hydration cost.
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
      className={className ? `relative aspect-[4/3] w-full overflow-hidden ${className}` : 'relative aspect-[4/3] w-full overflow-hidden'}
    >
      <SeasonalFrostFrame
        season={season}
        ambientEffects={ambientEffects}
        coverage={0.21}
        blur={1.2}
        seed={11}
        sparkle={0.4}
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
