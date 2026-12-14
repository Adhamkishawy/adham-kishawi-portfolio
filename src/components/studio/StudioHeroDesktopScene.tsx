import type { SeasonId } from '@/lib/seasons'

interface StudioHeroDesktopSceneProps {
  season: SeasonId
  className?: string
}

function DesktopWindowScene({ season }: { season: SeasonId }) {
  switch (season) {
    case 'winter':
      return (
        <g>
          <rect x="292" y="42" width="166" height="170" rx="8" fill="#4E6D8C" />
          <path d="M292 156 L458 156 L458 212 L292 212 Z" fill="#DAE6F2" />
          {/* Distant skyline silhouettes */}
          <path
            d="M296 164 L322 164 L322 140 L346 140 L346 164 L378 164 L378 134 L398 134 L398 164 L424 164 L424 146 L454 146 L454 176 L296 176 Z"
            fill="#324B63"
          />
          <circle cx="418" cy="76" r="14" fill="#F3E5C8" />
          <circle cx="424" cy="72" r="12" fill="#4E6D8C" />
          {/* Snowflakes inside pane */}
          <circle cx="326" cy="78" r="3" fill="#FFFFFF" />
          <circle cx="358" cy="98" r="2.5" fill="#FFFFFF" />
          <circle cx="390" cy="70" r="2" fill="#FFFFFF" />
          <circle cx="342" cy="120" r="2.5" fill="#FFFFFF" />
          <circle cx="436" cy="112" r="3" fill="#FFFFFF" />
        </g>
      )
    case 'spring':
      return (
        <g>
          <rect x="292" y="42" width="166" height="170" rx="8" fill="#DCECD9" />
          <path d="M292 160 Q375 138 458 156 L458 212 L292 212 Z" fill="#92C98A" />
          <circle cx="418" cy="76" r="15" fill="#F2B65A" />
          {/* Blossom branch silhouette */}
          <path
            d="M292 94 Q342 86 384 114"
            fill="none"
            stroke="#5A3F2E"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <circle cx="332" cy="86" r="7" fill="#F4DED3" />
          <circle cx="360" cy="96" r="8" fill="#FFFFFF" />
          <circle cx="386" cy="112" r="6" fill="#F4DED3" />
          <circle cx="346" cy="108" r="5" fill="#92C98A" />
        </g>
      )
    case 'summer':
      return (
        <g>
          <rect x="292" y="42" width="166" height="170" rx="8" fill="#F3E5C8" />
          <circle cx="408" cy="84" r="22" fill="#F0BE4E" />
          <circle cx="408" cy="84" r="14" fill="#F2B65A" />
          <path
            d="M292 162 L338 140 L388 154 L458 134 L458 212 L292 212 Z"
            fill="#CDB891"
          />
          {/* Sunlit window louvre stripes */}
          <path d="M300 58 L352 58" stroke="#F0BE4E" strokeWidth="4" strokeLinecap="round" />
          <path d="M300 72 L344 72" stroke="#F0BE4E" strokeWidth="4" strokeLinecap="round" />
          <path d="M300 86 L334 86" stroke="#F0BE4E" strokeWidth="4" strokeLinecap="round" />
        </g>
      )
    case 'autumn':
      return (
        <g>
          <rect x="292" y="42" width="166" height="170" rx="8" fill="#F4DED3" />
          <path d="M292 152 Q375 130 458 148 L458 212 L292 212 Z" fill="#E89264" />
          <circle cx="340" cy="92" r="16" fill="#F0BE4E" />
          {/* Drifting autumn leaves */}
          <ellipse cx="394" cy="76" rx="7" ry="4" transform="rotate(-24 394 76)" fill="#963F18" />
          <ellipse cx="424" cy="104" rx="6" ry="3.5" transform="rotate(18 424 104)" fill="#B26B12" />
          <ellipse cx="368" cy="118" rx="6" ry="3.5" transform="rotate(-12 368 118)" fill="#963F18" />
        </g>
      )
    case 'default':
    default:
      return (
        <g>
          <rect x="292" y="42" width="166" height="170" rx="8" fill="#D6EAE8" />
          <path
            d="M292 168 L320 168 L320 144 L348 144 L348 168 L384 168 L384 136 L412 136 L412 168 L458 168 L458 212 L292 212 Z"
            fill="#A7C4C2"
          />
          <circle cx="340" cy="84" r="14" fill="#F8FAF8" />
          <path d="M390 78 Q404 68 418 78 Q432 72 442 82 L386 82 Z" fill="#F8FAF8" />
        </g>
      )
  }
}

function DesktopSeasonalDeskProp({ season }: { season: SeasonId }) {
  switch (season) {
    case 'winter':
      return (
        <g>
          {/* Draped knit scarf edge + steaming mug */}
          <path
            d="M44 334 L112 334 L104 374 L48 374 Z"
            fill="var(--season)"
            stroke="var(--ink-line)"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path d="M56 350 L96 350" stroke="var(--season-soft)" strokeWidth="3" strokeLinecap="round" />
          <path
            d="M126 300 L158 300 L154 334 L130 334 Z"
            fill="var(--surface)"
            stroke="var(--ink-line)"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            d="M158 308 Q170 308 170 318 Q170 326 156 326"
            fill="none"
            stroke="var(--ink-line)"
            strokeWidth="2.5"
          />
          <path d="M136 286 Q132 276 138 268" fill="none" stroke="var(--season)" strokeWidth="2" strokeLinecap="round" />
          <path d="M148 288 Q152 276 146 268" fill="none" stroke="var(--season)" strokeWidth="2" strokeLinecap="round" />
        </g>
      )
    case 'spring':
      return (
        <g>
          {/* Ceramic bud vase with spring blossom */}
          <path
            d="M124 304 Q120 334 134 334 L152 334 Q166 334 162 304 Z"
            fill="var(--season-soft)"
            stroke="var(--ink-line)"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path d="M143 304 L143 276" stroke="var(--ink-line)" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="143" cy="272" r="7" fill="var(--season)" stroke="var(--ink-line)" strokeWidth="2" />
          <circle cx="132" cy="284" r="5" fill="#F4DED3" stroke="var(--ink-line)" strokeWidth="2" />
        </g>
      )
    case 'summer':
      return (
        <g>
          {/* Iced citrus glass with straw on cork coaster */}
          <rect
            x="120"
            y="330"
            width="44"
            height="6"
            rx="2"
            fill="var(--khaki)"
            stroke="var(--ink-line)"
            strokeWidth="2"
          />
          <path
            d="M126 290 L158 290 L154 330 L130 330 Z"
            fill="var(--season-soft)"
            stroke="var(--ink-line)"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path d="M130 304 L154 304 L152 326 L132 326 Z" fill="var(--season)" />
          <path d="M146 290 L158 268" stroke="var(--ink-line)" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      )
    case 'autumn':
      return (
        <g>
          {/* Warm mug + fallen autumn leaf on coaster */}
          <rect
            x="118"
            y="330"
            width="46"
            height="6"
            rx="2"
            fill="var(--season)"
            stroke="var(--ink-line)"
            strokeWidth="2"
          />
          <path
            d="M124 298 L156 298 L152 330 L128 330 Z"
            fill="var(--surface)"
            stroke="var(--ink-line)"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            d="M156 306 Q166 306 166 315 Q166 323 154 323"
            fill="none"
            stroke="var(--ink-line)"
            strokeWidth="2.5"
          />
          <ellipse
            cx="94"
            cy="330"
            rx="10"
            ry="5"
            transform="rotate(-18 94 330)"
            fill="var(--season)"
            stroke="var(--ink-line)"
            strokeWidth="2"
          />
        </g>
      )
    case 'default':
    default:
      return null
  }
}

/**
 * Desktop cel-shaded studio illustration (`640×460`). Always wrapped in
 * `dir="ltr"` and `aria-hidden="true"` so architectural proportions never mirror
 * in RTL (`Principle II` & `contracts/studio-slots.md`).
 *
 * T010 (feature 005): the scene OPENS INTO the fixed room stage — the old
 * rounded-card backdrop and its in-card wainscot band are gone, and the
 * furniture (window, shelf, note, lamp, monitor, desk, chair) now sits
 * directly on the room wall behind it. The viewBox is unchanged so the
 * perch layout, the reserved mascot zone and first-paint behavior are
 * untouched (FR-003).
 */
export default function StudioHeroDesktopScene({ season, className }: StudioHeroDesktopSceneProps) {
  return (
    <div
      dir="ltr"
      aria-hidden="true"
      data-studio-slot="hero-desktop"
      data-season-scene={season}
      className={className}
    >
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 640 460"
        shapeRendering="geometricPrecision"
        className="h-auto w-full select-none"
      >
        {/* T010: no card chrome — the room stage (`StudioRoomStage`) supplies
            the wall and wainscot this furniture now lives against. */}

        {/* Framed studio window */}
        <rect
          x="282"
          y="32"
          width="186"
          height="190"
          rx="12"
          fill="var(--khaki)"
          stroke="var(--ink-line)"
          strokeWidth="2.5"
        />
        <DesktopWindowScene season={season} />
        <rect
          x="292"
          y="42"
          width="166"
          height="170"
          rx="8"
          fill="none"
          stroke="var(--ink-line)"
          strokeWidth="2.5"
        />
        {/* Window muntins */}
        <line x1="375" y1="42" x2="375" y2="212" stroke="var(--ink-line)" strokeWidth="2.5" />
        <line x1="292" y1="128" x2="458" y2="128" stroke="var(--ink-line)" strokeWidth="2.5" />

        {/* Left floating shelf + books + terracotta succulent */}
        <rect
          x="44"
          y="108"
          width="176"
          height="14"
          rx="4"
          fill="var(--brown)"
          stroke="var(--ink-line)"
          strokeWidth="2.5"
        />
        <rect
          x="56"
          y="60"
          width="18"
          height="48"
          rx="2"
          fill="var(--season)"
          stroke="var(--ink-line)"
          strokeWidth="2.5"
        />
        <rect
          x="74"
          y="68"
          width="16"
          height="40"
          rx="2"
          fill="var(--khaki)"
          stroke="var(--ink-line)"
          strokeWidth="2.5"
        />
        <rect
          x="90"
          y="56"
          width="18"
          height="52"
          rx="2"
          fill="var(--accent)"
          stroke="var(--ink-line)"
          strokeWidth="2.5"
        />
        {/* Potted plant */}
        <path
          d="M156 80 L190 80 L184 108 L162 108 Z"
          fill="#B96846"
          stroke="var(--ink-line)"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <g className="studio-plant-sway">
          <path
            d="M173 80 Q154 60 162 50 Q174 62 173 80 Z"
            fill="#2F6332"
            stroke="var(--ink-line)"
            strokeWidth="2"
          />
          <path
            d="M173 80 Q192 58 186 48 Q174 60 173 80 Z"
            fill="#4A8650"
            stroke="var(--ink-line)"
            strokeWidth="2"
          />
        </g>

        {/* Pinned studio note card on wall */}
        <rect
          x="502"
          y="74"
          width="88"
          height="68"
          rx="6"
          fill="var(--bg)"
          stroke="var(--ink-line)"
          strokeWidth="2.5"
        />
        <circle cx="546" cy="82" r="4" fill="var(--season)" stroke="var(--ink-line)" strokeWidth="2" />
        <line x1="518" y1="100" x2="574" y2="100" stroke="var(--ink-line)" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="518" y1="114" x2="562" y2="114" stroke="var(--season)" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="518" y1="128" x2="554" y2="128" stroke="var(--ink-line)" strokeWidth="2.5" strokeLinecap="round" />

        {/* Lamp glow light cone (pure CSS shift for Daylight vs Lamp-on) */}
        <polygon
          points="512,174 378,334 596,334 552,174"
          fill="var(--lamp)"
          className="studio-lamp-glow"
        />

        {/* Swing-arm desk lamp */}
        <path
          d="M524 334 L574 334 L568 324 L530 324 Z"
          fill="var(--brown)"
          stroke="var(--ink-line)"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <polyline
          points="549,324 576,246 534,174"
          fill="none"
          stroke="var(--ink-line)"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="576" cy="246" r="5" fill="var(--khaki)" stroke="var(--ink-line)" strokeWidth="2.5" />
        <path
          d="M506 176 Q532 146 558 176 Z"
          fill="var(--lamp)"
          stroke="var(--ink-line)"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />

        {/* Studio monitor */}
        <rect
          x="294"
          y="314"
          width="52"
          height="20"
          rx="4"
          fill="var(--brown)"
          stroke="var(--ink-line)"
          strokeWidth="2.5"
        />
        <rect
          x="312"
          y="286"
          width="16"
          height="30"
          fill="var(--khaki)"
          stroke="var(--ink-line)"
          strokeWidth="2.5"
        />
        <rect
          x="196"
          y="156"
          width="248"
          height="136"
          rx="10"
          fill="var(--brown)"
          stroke="var(--ink-line)"
          strokeWidth="2.5"
        />
        <rect
          x="208"
          y="168"
          width="224"
          height="112"
          rx="5"
          fill="var(--bg)"
          stroke="var(--ink-line)"
          strokeWidth="2"
        />
        {/* Clean editorial code window inside monitor */}
        <rect x="208" y="168" width="224" height="18" rx="3" fill="var(--season-soft)" />
        <circle cx="220" cy="177" r="3" fill="var(--season)" />
        <circle cx="230" cy="177" r="3" fill="var(--lamp)" />
        <rect x="222" y="198" width="76" height="8" rx="4" fill="var(--season)" />
        <rect x="222" y="214" width="128" height="7" rx="3.5" fill="var(--khaki)" />
        <rect x="236" y="229" width="96" height="7" rx="3.5" fill="var(--ink-line)" opacity="0.45" />
        <rect x="236" y="244" width="142" height="7" rx="3.5" fill="var(--season)" opacity="0.85" />
        <rect x="222" y="259" width="64" height="7" rx="3.5" fill="var(--lamp)" />

        {/* Desk notebook + pen + keyboard */}
        <rect
          x="248"
          y="322"
          width="144"
          height="12"
          rx="4"
          fill="var(--bg)"
          stroke="var(--ink-line)"
          strokeWidth="2.5"
        />
        <rect
          x="412"
          y="314"
          width="74"
          height="20"
          rx="3"
          fill="var(--season-soft)"
          stroke="var(--ink-line)"
          strokeWidth="2.5"
        />
        <line x1="422" y1="322" x2="474" y2="322" stroke="var(--ink-line)" strokeWidth="2" strokeLinecap="round" />

        {/* Seasonal desk prop slot */}
        <DesktopSeasonalDeskProp season={season} />

        {/* Studio desk plank & legs — with a front EDGE face (T010 amendment:
            Adham's 2026-12-12 review — the desk should sit at an angle, not
            stare flat at the viewer; the parallelogram front + tilted chair
            imply the turn within the cel language). */}
        <rect
          x="32"
          y="334"
          width="576"
          height="22"
          rx="6"
          fill="var(--khaki)"
          stroke="var(--ink-line)"
          strokeWidth="2.5"
        />
        {/* Desk front edge: the angled face turning toward the room */}
        <path
          d="M44 356 L596 356 L584 372 L56 372 Z"
          fill="color-mix(in srgb, var(--khaki) 72%, var(--ink) 28%)"
          stroke="var(--ink-line)"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <rect
          x="64"
          y="366"
          width="20"
          height="82"
          fill="var(--brown)"
          stroke="var(--ink-line)"
          strokeWidth="2.5"
        />
        <rect
          x="556"
          y="366"
          width="20"
          height="82"
          fill="var(--brown)"
          stroke="var(--ink-line)"
          strokeWidth="2.5"
        />

        {/* The desk rug: grounds the furniture on the room's wall plane without
            pretending a private floor (visual-qa cycle 2 — a hard floor strip
            read as a floating collage; a rug is how a desk sits on a floor you
            are looking at from across the room). */}
        <rect x="96" y="424" width="448" height="34" rx="17" fill="color-mix(in srgb, var(--khaki) 55%, var(--surface) 45%)" stroke="var(--ink-line)" strokeWidth="2.4" />
        <rect x="112" y="431" width="416" height="20" rx="10" fill="none" stroke="var(--ink-line)" strokeWidth="1.6" opacity="0.5" />
        <ellipse cx="320" cy="452" rx="200" ry="5" fill="var(--ink-line)" opacity="0.1" />

        {/* Foreground studio chair silhouette — slightly turned into the angle */}
        <g transform="rotate(-5 320 405)">
          <rect
            x="252"
            y="376"
            width="136"
            height="58"
            rx="14"
            fill="var(--season)"
            stroke="var(--ink-line)"
            strokeWidth="2.5"
          />
          <rect
            x="266"
            y="388"
            width="108"
            height="10"
            rx="5"
            fill="var(--season-soft)"
            opacity="0.7"
          />
        </g>
      </svg>
    </div>
  )
}
