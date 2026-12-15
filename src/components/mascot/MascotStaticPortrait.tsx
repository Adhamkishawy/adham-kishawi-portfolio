import { CONCEPT_C_PALETTE, SEASON_ACCENT_PIN } from '@/lib/mascot/concept-c-parts'
import type { MascotMood, MascotSeason } from '@/lib/mascot/rig'

type MascotStaticPortraitProps = {
  mood: MascotMood
  season: MascotSeason
  compact: boolean
}

/**
 * Calm static Concept-C portrait for reduced-motion / saveData / ambient-paused
 * visitors (`0` continuous animations, never mirrors artwork in RTL).
 */
export default function MascotStaticPortrait({ mood, season, compact }: MascotStaticPortraitProps) {
  const p = CONCEPT_C_PALETTE
  const isNight = mood === 'night'
  const w = compact ? 112 : 160
  const h = compact ? 140 : 210
  const seasonPin = SEASON_ACCENT_PIN[season] ?? SEASON_ACCENT_PIN.default

  return (
    <div dir="ltr" className="select-none">
      <svg
        aria-hidden="true"
        focusable="false"
        width={w}
        height={h}
        viewBox="0 0 160 210"
        shapeRendering="geometricPrecision"
      >
        {/* Ground shadow */}
        <ellipse
          cx="80"
          cy="198"
          rx="34"
          ry="6"
          fill={isNight ? 'rgba(6, 10, 16, 0.45)' : 'rgba(28, 38, 41, 0.16)'}
        />

        {/* Trousers & Sneakers */}
        <rect
          x="61"
          y="140"
          width="15"
          height="46"
          rx="7.5"
          fill={p.trousersShade}
          stroke={p.outline}
          strokeWidth="2.1"
        />
        <rect
          x="84"
          y="140"
          width="15"
          height="46"
          rx="7.5"
          fill={p.trousers}
          stroke={p.outline}
          strokeWidth="2.1"
        />
        <rect
          x="59"
          y="181"
          width="20"
          height="11"
          rx="5"
          fill={p.shoe}
          stroke={p.outline}
          strokeWidth="2.1"
        />
        <rect
          x="83"
          y="181"
          width="20"
          height="11"
          rx="5"
          fill={p.shoe}
          stroke={p.outline}
          strokeWidth="2.1"
        />

        {/* Arms */}
        <rect
          x="48"
          y="98"
          width="12"
          height="42"
          rx="6"
          fill={p.jacketShade}
          stroke={p.outline}
          strokeWidth="2"
        />
        <circle cx="54" cy="143" r="5.8" fill={p.skinShade} stroke={p.outline} strokeWidth="2" />

        <rect
          x="100"
          y="98"
          width="12"
          height="42"
          rx="6"
          fill={p.jacket}
          stroke={p.outline}
          strokeWidth="2"
        />
        <circle cx="106" cy="143" r="5.8" fill={p.skin} stroke={p.outline} strokeWidth="2" />

        {/* Night mode coffee mug held calmly */}
        {isNight ? (
          <g>
            <rect
              x="102"
              y="129"
              width="14"
              height="15"
              rx="3"
              fill={p.mugBody}
              stroke={p.outline}
              strokeWidth="1.8"
            />
            <rect x="104" y="130" width="10" height="3" fill={p.mugCoffee} />
          </g>
        ) : null}

        {/* Henley & Beige Zip Jacket */}
        <rect
          x="60"
          y="94"
          width="40"
          height="50"
          rx="10"
          fill={p.henley}
          stroke={p.outline}
          strokeWidth="2.2"
        />
        <line x1="80" y1="96" x2="80" y2="112" stroke={p.henleyShade} strokeWidth="1.6" />
        <rect
          x="55"
          y="93"
          width="17"
          height="50"
          rx="7"
          fill={p.jacket}
          stroke={p.outline}
          strokeWidth="2.2"
        />
        <rect
          x="88"
          y="93"
          width="17"
          height="50"
          rx="7"
          fill={p.jacket}
          stroke={p.outline}
          strokeWidth="2.2"
        />
        <rect
          x="53"
          y="91"
          width="14"
          height="7"
          rx="3"
          fill={p.jacketShade}
          stroke={p.outline}
          strokeWidth="2"
        />
        <rect
          x="93"
          y="91"
          width="14"
          height="7"
          rx="3"
          fill={p.jacketShade}
          stroke={p.outline}
          strokeWidth="2"
        />
        <circle cx="96" cy="106" r="3.2" fill={seasonPin} />

        {/* Night mode collar-clipped sunglasses */}
        {isNight ? (
          <g transform="translate(81 113) rotate(84) scale(0.56)">
            <rect
              x="-18"
              y="-7"
              width="15"
              height="11"
              rx="4"
              fill={p.sunglassesLens}
              stroke={p.sunglassesFrame}
              strokeWidth="2"
            />
            <rect
              x="3"
              y="-7"
              width="15"
              height="11"
              rx="4"
              fill={p.sunglassesLens}
              stroke={p.sunglassesFrame}
              strokeWidth="2"
            />
            <line x1="-3" y1="-3" x2="3" y2="-3" stroke={p.sunglassesFrame} strokeWidth="2" />
          </g>
        ) : null}

        {/* Head & Hair */}
        <rect x="73" y="84" width="14" height="14" rx="4" fill={p.skinShade} />
        <circle cx="80" cy="60" r="27" fill={p.hair} />
        <rect
          x="57"
          y="44"
          width="46"
          height="46"
          rx="20"
          fill={p.skin}
          stroke={isNight ? p.nightRim : p.outline}
          strokeWidth="2.3"
        />
        <path
          d="M 56 58 Q 68 34 98 42 Q 108 52 102 64 Q 86 50 70 58 Z"
          fill={p.hair}
          stroke={p.outline}
          strokeWidth="2.1"
        />

        {/* Eyes & Smile */}
        <circle cx="71" cy="66" r="4" fill="#FFFFFF" />
        <circle cx="71" cy="66" r="2.2" fill="#251B16" />
        <circle cx="89" cy="66" r="4" fill="#FFFFFF" />
        <circle cx="89" cy="66" r="2.2" fill="#251B16" />
        <path
          d="M 74 79 Q 80 84 86 79"
          fill="none"
          stroke={p.outline}
          strokeWidth="2"
          strokeLinecap="round"
        />

        {/* Daylight worn silver sunglasses */}
        {!isNight ? (
          <g transform="translate(80 66)">
            <rect
              x="-18"
              y="-7"
              width="15"
              height="11"
              rx="4"
              fill={p.sunglassesLens}
              stroke={p.sunglassesFrame}
              strokeWidth="2"
            />
            <rect
              x="3"
              y="-7"
              width="15"
              height="11"
              rx="4"
              fill={p.sunglassesLens}
              stroke={p.sunglassesFrame}
              strokeWidth="2"
            />
            <line x1="-3" y1="-3" x2="3" y2="-3" stroke={p.sunglassesFrame} strokeWidth="2" />
          </g>
        ) : null}
      </svg>
    </div>
  )
}
