import type { SeasonId } from '@/lib/seasons'

interface StudioHeroMobileSceneProps {
  season: SeasonId
  className?: string
}

function MobileWindowView({ season }: { season: SeasonId }) {
  switch (season) {
    case 'winter':
      return (
        <g>
          <rect x="128" y="20" width="96" height="86" rx="8" fill="#4E6D8C" />
          <path d="M128 82 L224 82 L224 106 L128 106 Z" fill="#DAE6F2" />
          <circle cx="198" cy="40" r="9" fill="#F3E5C8" />
          <circle cx="202" cy="38" r="7.5" fill="#4E6D8C" />
          <circle cx="152" cy="48" r="2.2" fill="#FFFFFF" />
          <circle cx="172" cy="60" r="2" fill="#FFFFFF" />
        </g>
      )
    case 'spring':
      return (
        <g>
          <rect x="128" y="20" width="96" height="86" rx="8" fill="#DCECD9" />
          <path d="M128 84 Q176 72 224 84 L224 106 L128 106 Z" fill="#92C98A" />
          <circle cx="198" cy="42" r="9" fill="#F2B65A" />
          <circle cx="154" cy="54" r="6" fill="#F4DED3" />
          <circle cx="168" cy="62" r="5" fill="#FFFFFF" />
        </g>
      )
    case 'summer':
      return (
        <g>
          <rect x="128" y="20" width="96" height="86" rx="8" fill="#F3E5C8" />
          <circle cx="194" cy="46" r="14" fill="#F0BE4E" />
          <path d="M128 84 L172 72 L224 80 L224 106 L128 106 Z" fill="#CDB891" />
        </g>
      )
    case 'autumn':
      return (
        <g>
          <rect x="128" y="20" width="96" height="86" rx="8" fill="#F4DED3" />
          <path d="M128 84 Q176 72 224 82 L224 106 L128 106 Z" fill="#E89264" />
          <ellipse cx="188" cy="46" rx="5.5" ry="3" transform="rotate(-20 188 46)" fill="#963F18" />
          <ellipse cx="156" cy="58" rx="5" ry="3" transform="rotate(14 156 58)" fill="#B26B12" />
        </g>
      )
    case 'default':
    default:
      return (
        <g>
          <rect x="128" y="20" width="96" height="86" rx="8" fill="#D6EAE8" />
          <path
            d="M128 86 L152 86 L152 72 L176 72 L176 86 L202 86 L202 68 L224 68 L224 106 L128 106 Z"
            fill="#A7C4C2"
          />
          <circle cx="154" cy="44" r="9" fill="#F8FAF8" />
        </g>
      )
  }
}

/**
 * Compact portrait mobile studio composition (`360×190`) engineered for the
 * `320px`–`640px` fold: pairs a framed studio window, monitor corner, desk
 * lamp cone, and seasonal desk accent in tight height so headline, CTAs, and
 * intent links remain unobstructed above the fold (`contracts/studio-slots.md`).
 *
 * T010 (feature 005): the rounded-card backdrop is dissolved — the furniture
 * opens into the fixed room stage behind it. ViewBox unchanged (zero CLS).
 */
export default function StudioHeroMobileScene({ season, className }: StudioHeroMobileSceneProps) {
  return (
    <div
      dir="ltr"
      aria-hidden="true"
      data-studio-slot="hero-mobile"
      data-season-scene={season}
      className={className}
    >
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 360 190"
        shapeRendering="geometricPrecision"
        className="h-auto w-full select-none"
      >
        {/* T010: no card chrome — the room stage supplies the wall behind. */}

        {/* Framed studio window */}
        <rect
          x="122"
          y="14"
          width="108"
          height="98"
          rx="10"
          fill="var(--khaki)"
          stroke="var(--ink-line)"
          strokeWidth="2.5"
        />
        <MobileWindowView season={season} />
        <rect
          x="128"
          y="20"
          width="96"
          height="86"
          rx="8"
          fill="none"
          stroke="var(--ink-line)"
          strokeWidth="2.5"
        />
        <line x1="176" y1="20" x2="176" y2="106" stroke="var(--ink-line)" strokeWidth="2.5" />

        {/* Warm lamp glow cone */}
        <polygon
          points="272,66 206,154 328,154 300,66"
          fill="var(--lamp)"
          className="studio-lamp-glow"
        />

        {/* Compact desk monitor */}
        <rect
          x="84"
          y="74"
          width="124"
          height="74"
          rx="8"
          fill="var(--brown)"
          stroke="var(--ink-line)"
          strokeWidth="2.5"
        />
        <rect
          x="92"
          y="82"
          width="108"
          height="58"
          rx="4"
          fill="var(--bg)"
          stroke="var(--ink-line)"
          strokeWidth="2"
        />
        <rect x="102" y="96" width="48" height="6" rx="3" fill="var(--season)" />
        <rect x="102" y="108" width="76" height="5" rx="2.5" fill="var(--khaki)" />
        <rect x="102" y="119" width="60" height="5" rx="2.5" fill="var(--lamp)" />

        {/* Compact desk lamp */}
        <polyline
          points="296,154 314,104 286,66"
          fill="none"
          stroke="var(--ink-line)"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M268 68 Q286 48 304 68 Z"
          fill="var(--lamp)"
          stroke="var(--ink-line)"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />

        {/* Compact seasonal accent mug/leaf/sprig on left of desk */}
        <rect
          x="36"
          y="128"
          width="26"
          height="26"
          rx="4"
          fill={season === 'default' ? 'var(--khaki)' : 'var(--season)'}
          stroke="var(--ink-line)"
          strokeWidth="2.5"
        />
        <circle cx="49" cy="141" r="4" fill="var(--surface)" />

        {/* Studio desk plank */}
        <rect
          x="18"
          y="154"
          width="324"
          height="14"
          rx="5"
          fill="var(--khaki)"
          stroke="var(--ink-line)"
          strokeWidth="2.5"
        />
      </svg>
    </div>
  )
}
