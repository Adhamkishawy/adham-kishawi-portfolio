import type { SeasonId } from '@/lib/seasons'

/**
 * Architectural studio room backdrop for the IN-FLOW stage
 * (contracts/room-dom.md §2, architecture B). Every coordinate is PHYSICAL
 * (`left`/`right`/`x`/`y`) so Arabic RTL mirrors page flow without mirroring
 * architectural framing (constitution II).
 *
 * Restored with warm, living cel-shaded studio illustrations matching
 * `BrushaStudioHeroScene` (`--surface`, `--khaki`, `--brown`, `--accent`,
 * `--lamp`, `--season-soft`, `--ink-line`) plus subtle botanical sway.
 */

/* ------------------------------------------------------- architecture bands */

export function StudioRoomWallLayer() {
  return (
    <div
      data-room-layer="wall" /* logical-css-ignore: decorative room art uses physical coords (contracts/room-dom.md §2) */
      className="studio-paper-grain pointer-events-none absolute inset-0"
      style={{
        backgroundImage:
          'radial-gradient(ellipse 80% 34% at 50% 0%, color-mix(in srgb, var(--surface) 60%, transparent) 0%, transparent 100%)',
      }}
    />
  )
}

export function StudioRoomWainscotBand() {
  return (
    <div
      data-room-layer="wainscot"
      className="studio-room-wainscot pointer-events-none absolute right-0 bottom-[var(--room-floor-h)] left-0 h-[var(--room-wainscot-h)] border-t-[2.5px] border-ink-line" /* logical-css-ignore: decorative room art uses physical coords (contracts/room-dom.md §2) */
      style={{
        backgroundColor: 'color-mix(in srgb, var(--season-soft) 52%, var(--surface) 48%)',
        backgroundImage:
          'repeating-linear-gradient(90deg, transparent 0 156px, color-mix(in srgb, var(--ink-line) 12%, transparent) 156px 158px)',
      }}
    />
  )
}

export function StudioRoomFloorBand() {
  // Seamless 260×104 staggered hardwood plank tile (two offset plank rows + gentle wood grain).
  const plankTile =
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='260' height='104' viewBox='0 0 260 104'%3E%3Cg fill='none' stroke='%233a2a20' stroke-opacity='0.2' stroke-width='1.5'%3E%3Cpath d='M0 52 H260 M0 103.5 H260 M56 0 V52 M186 52 V104'/%3E%3Cpath d='M84 22 H132 M176 34 H214 M22 76 H68 M104 82 H152 M204 70 H242' stroke-opacity='0.08' stroke-linecap='round'/%3E%3C/g%3E%3C/svg%3E\")"

  return (
    <div
      data-room-layer="floor"
      data-room-season-slot="room-props"
      className="studio-room-floor pointer-events-none absolute right-0 bottom-0 left-0 h-[var(--room-floor-h)]" /* logical-css-ignore: decorative room art uses physical coords (contracts/room-dom.md §2) */
      style={{
        backgroundColor: 'color-mix(in srgb, var(--khaki) 48%, var(--bg) 52%)',
        backgroundImage: plankTile,
        backgroundPosition: '0 10px',
        backgroundRepeat: 'repeat',
      }}
    >
      {/* Solid studio baseboard trim separating wainscot & wooden floorboards */}
      <div
        className="absolute top-0 right-0 left-0 h-[10px] border-y-[2px]" /* logical-css-ignore: decorative room art uses physical coords (contracts/room-dom.md §2) */
        style={{
          backgroundColor: 'color-mix(in srgb, var(--brown) 28%, var(--khaki) 72%)',
          borderColor: 'color-mix(in srgb, var(--ink-line) 55%, transparent)',
        }}
      />
    </div>
  )
}

export function StudioRoomCeilingLine() {
  return (
    <div
      data-room-layer="ceiling"
      className="pointer-events-none absolute top-0 right-0 left-0 h-[4px] border-b" /* logical-css-ignore: decorative room art uses physical coords (contracts/room-dom.md §2) */
      style={{
        backgroundColor: 'color-mix(in srgb, var(--khaki) 30%, transparent)',
        borderColor: 'color-mix(in srgb, var(--ink-line) 22%, transparent)',
      }}
    />
  )
}

/* ----------------------------------------------------- studio gutter scenes */

function windowSkyFill(season: SeasonId): string {
  switch (season) {
    case 'winter':
      return '#8bc8ee'
    case 'spring':
      return '#a9def9'
    case 'summer':
      return '#fde68a'
    case 'autumn':
      return '#f6bd8e'
    default:
      return '#9fd5f4'
  }
}

/** Living seasonal window with potted fern on sill in outer left gutter (`1440px+`). */
export function StudioRoomWindowLayer({ season }: { season: SeasonId }) {
  const sky = windowSkyFill(season)
  const snowSill = season === 'winter'

  return (
    <div
      data-room-layer="window"
      data-room-season-slot="window"
      data-season-tone={season}
      className="pointer-events-none absolute top-[54%] right-[calc(50%_+_35.5rem)] hidden w-[clamp(112px,9vw,156px)] opacity-85 min-[1440px]:block" /* logical-css-ignore: decorative room art uses physical coords (contracts/room-dom.md §2) */
    >
      <svg viewBox="0 0 140 176" shapeRendering="geometricPrecision" aria-hidden="true" focusable="false" className="h-auto w-full select-none">
        {/* Outer frame */}
        <rect x="10" y="10" width="120" height="136" rx="14" fill="var(--khaki)" stroke="var(--ink-line)" strokeWidth="2.8" />
        {/* Sky panes */}
        <rect x="20" y="20" width="100" height="116" rx="8" fill={sky} stroke="var(--ink-line)" strokeWidth="2" />
        {/* Clouds / seasonal motif */}
        <circle cx="94" cy="44" r="10" fill="#ffffff" opacity="0.82" />
        <path d="M32 62 C 42 52, 58 52, 68 62 Z" fill="#ffffff" opacity="0.72" />
        {snowSill ? (
          <>
            <circle cx="44" cy="40" r="2.5" fill="#ffffff" />
            <circle cx="78" cy="74" r="2" fill="#ffffff" />
            <circle cx="52" cy="96" r="2.2" fill="#ffffff" />
            <path d="M22 128 Q 52 118, 84 128 Q 106 120, 118 128 L 118 136 L 22 136 Z" fill="#ffffff" />
          </>
        ) : null}
        {/* Mullions */}
        <line x1="70" y1="20" x2="70" y2="136" stroke="var(--ink-line)" strokeWidth="2.8" />
        <line x1="20" y1="78" x2="120" y2="78" stroke="var(--ink-line)" strokeWidth="2.8" />
        {/* Wooden window sill */}
        <rect x="4" y="142" width="132" height="14" rx="5" fill="var(--brown)" stroke="var(--ink-line)" strokeWidth="2.6" />
        {/* Potted swaying sill plant */}
        <g className="studio-plant-sway">
          <path d="M92 126 C 84 108, 82 92, 92 84 C 98 96, 100 112, 92 126 Z" fill="#428458" stroke="var(--ink-line)" strokeWidth="1.8" />
          <path d="M98 126 C 102 108, 110 96, 118 92 C 114 106, 108 118, 98 126 Z" fill="#6f9f6a" stroke="var(--ink-line)" strokeWidth="1.8" />
        </g>
        <path d="M84 126 H108 L104 142 H88 Z" fill="#ec6c54" stroke="var(--ink-line)" strokeWidth="2.2" strokeLinejoin="round" />
      </svg>
    </div>
  )
}

/**
 * Adham's library — real tall 5-shelf bookcase standing solidly on the wood
 * floorboards beside `#contact` & Footer (restored from Feature 003 / 695e81b
 * per Adham's request).
 *
 * Verified real books only (constitution VII):
 * - Face-out: «يوتوبيا» & «ما وراء الطبيعة» — Ahmed Khaled Tawfik.
 * - Stacked spines: Dr. Mohamed Taha («علاقات خطرة») & Dr. Yousef Al-Hasany
 *   («عقدك النفسية سجنك الأبدي» & «قوانين التحرر من الصراع»).
 */
function FaceOutBook({
  x,
  y,
  w,
  h,
  title,
  author,
  fill,
}: {
  x: number
  y: number
  w: number
  h: number
  title: string | [string, string]
  author: string
  fill: string
}) {
  const cx = x + w / 2 + 2
  return (
    <g fontFamily="var(--font-body-arabic)">
      <rect x={x} y={y} width={w} height={h} rx="3" fill={fill} stroke="var(--ink-line)" strokeWidth="2.4" />
      <rect x={x} y={y} width="5.5" height={h} rx="3" fill="var(--ink)" opacity="0.16" />
      {Array.isArray(title) ? (
        <>
          <text x={cx} y={y + h * 0.34} direction="rtl" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--on-accent)">
            {title[0]}
          </text>
          <text x={cx} y={y + h * 0.5} direction="rtl" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--on-accent)">
            {title[1]}
          </text>
        </>
      ) : (
        <text x={cx} y={y + h * 0.42} direction="rtl" textAnchor="middle" fontSize="15" fontWeight="700" fill="var(--on-accent)">
          {title}
        </text>
      )}
      <text x={cx} y={y + h * 0.72} direction="rtl" textAnchor="middle" fontSize="6.5" fill="var(--on-accent)" opacity="0.92">
        {author}
      </text>
    </g>
  )
}

function SpineRun({ x, top, bottom }: { x: number; top: number; bottom: number }) {
  const panel = 'color-mix(in srgb, var(--surface) 78%, var(--khaki) 22%)'
  const spines: Array<{ w: number; h: number; fill: string; lean?: boolean }> = [
    { w: 13, h: 54, fill: 'var(--accent)' },
    { w: 11, h: 48, fill: panel },
    { w: 14, h: 58, fill: 'var(--season)' },
    { w: 12, h: 50, fill: 'color-mix(in srgb, var(--khaki) 70%, var(--ink) 30%)' },
    { w: 13, h: 56, fill: panel },
    { w: 12, h: 46, fill: 'var(--accent)' },
    { w: 14, h: 52, fill: 'var(--season)' },
  ]
  let cursor = x
  const parts: Array<React.ReactNode> = []
  for (const [i, s] of spines.entries()) {
    const y = bottom - s.h
    if (s.lean ?? i === 4) {
      parts.push(
        <path
          key={i}
          d={`M${cursor} ${bottom} L${cursor + 4} ${top + 14} L${cursor + 4 + s.w} ${top + 18} L${cursor + 3 + s.w} ${bottom} Z`}
          fill={s.fill}
          stroke="var(--ink-line)"
          strokeWidth="2"
          strokeLinejoin="round"
        />,
      )
      cursor += s.w + 3
    } else {
      parts.push(
        <rect
          key={i}
          x={cursor}
          y={y}
          width={s.w}
          height={s.h}
          rx="2"
          fill={s.fill}
          stroke="var(--ink-line)"
          strokeWidth="2"
        />,
      )
      parts.push(
        <line
          key={`b${i}`}
          x1={cursor + 2.5}
          y1={y + 7}
          x2={cursor + s.w - 2.5}
          y2={y + 7}
          stroke="var(--ink-line)"
          strokeWidth="1.6"
          opacity="0.55"
        />,
      )
      cursor += s.w + 2.5
    }
  }
  return <g>{parts}</g>
}

export function StudioRoomBookcaseLayer() {
  const wood = 'color-mix(in srgb, var(--khaki) 78%, var(--brown) 22%)'
  const panel = 'color-mix(in srgb, var(--surface) 78%, var(--khaki) 22%)'

  return (
    <div
      data-room-layer="bookcase"
      data-room-season-slot="room-props"
      className="pointer-events-none absolute bottom-[var(--room-floor-h)] right-[calc(50%_+_32.5rem)] hidden w-[clamp(160px,11.8vw,232px)] min-[1440px]:block" /* logical-css-ignore: decorative room art uses physical coords (contracts/room-dom.md §2) */
    >
      <svg viewBox="0 0 300 640" shapeRendering="geometricPrecision" aria-hidden="true" focusable="false" className="h-auto w-full select-none">
        {/* Contact shadow where bookcase meets floorboards */}
        <ellipse cx="150" cy="634" rx="132" ry="9" fill="var(--ink)" opacity="0.14" />
        {/* Case shell */}
        <rect x="12" y="8" width="276" height="620" rx="9" fill={wood} stroke="var(--ink-line)" strokeWidth="2.6" />
        <rect x="24" y="20" width="252" height="596" rx="5" fill={panel} stroke="var(--ink-line)" strokeWidth="2.2" />

        {/* Shelf 1 (top): coffee cup + trailing plant */}
        <line x1="24" y1="118" x2="276" y2="118" stroke="var(--ink-line)" strokeWidth="2.4" />
        <g>
          <path d="M196 82 L226 82 L222 104 L200 104 Z" fill="#B96846" stroke="var(--ink-line)" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M226 86 Q238 92 226 99" fill="none" stroke="var(--ink-line)" strokeWidth="2.2" />
          <path d="M211 82 Q198 66 204 58 Q213 68 211 82 Z" fill="var(--season)" stroke="var(--ink-line)" strokeWidth="2" className="studio-plant-sway" />
        </g>
        <SpineRun x={36} top={20} bottom={116} />

        {/* Shelf 2: face-out display — يوتوبيا + ما وراء الطبيعة */}
        <line x1="24" y1="238" x2="276" y2="238" stroke="var(--ink-line)" strokeWidth="2.4" />
        <FaceOutBook x={36} y={128} w={62} h={102} title="يوتوبيا" author="أحمد خالد توفيق" fill="var(--accent)" />
        <FaceOutBook x={110} y={128} w={62} h={102} title={['ما وراء', 'الطبيعة']} author="أحمد خالد توفيق" fill="var(--season)" />
        <SpineRun x={186} top={128} bottom={236} />

        {/* Shelf 3: full spine run */}
        <line x1="24" y1="358" x2="276" y2="358" stroke="var(--ink-line)" strokeWidth="2.4" />
        <SpineRun x={36} top={248} bottom={356} />

        {/* Shelf 4: Arabic psychology & self-growth corner */}
        <line x1="24" y1="478" x2="276" y2="478" stroke="var(--ink-line)" strokeWidth="2.4" />
        <g fontFamily="var(--font-body-arabic)">
          <rect x="44" y="446" width="104" height="16" rx="2" fill="var(--season)" stroke="var(--ink-line)" strokeWidth="2" />
          <text x="96" y="458" direction="rtl" textAnchor="middle" fontSize="7.5" fill="var(--on-season)">د. محمد طه — علم النفس</text>
          <rect x="36" y="462" width="112" height="16" rx="2" fill="var(--accent)" stroke="var(--ink-line)" strokeWidth="2" />
          <text x="92" y="474" direction="rtl" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--on-accent)">علاقات خطرة</text>
          <rect x="168" y="446" width="104" height="16" rx="2" fill="var(--season)" stroke="var(--ink-line)" strokeWidth="2" />
          <text x="220" y="458" direction="rtl" textAnchor="middle" fontSize="7.5" fill="var(--on-season)">قوانين التحرر من الصراع</text>
          <rect x="160" y="462" width="112" height="16" rx="2" fill="var(--accent)" stroke="var(--ink-line)" strokeWidth="2" />
          <text x="216" y="474" direction="rtl" textAnchor="middle" fontSize="7" fontWeight="700" fill="var(--on-accent)">عقدك النفسية سجنك الأبدي</text>
        </g>

        {/* Shelf 5 (bottom) */}
        <line x1="24" y1="598" x2="276" y2="598" stroke="var(--ink-line)" strokeWidth="2.4" />
        <SpineRun x={40} top={486} bottom={596} />
        <rect x="12" y="614" width="276" height="14" rx="4" fill={wood} stroke="var(--ink-line)" strokeWidth="2.6" />
      </svg>
    </div>
  )
}

/** Mid-page studio wall gallery: clock, framed landscape + code snippet, floating shelf (`1440px+`). */
export function StudioRoomGalleryLayer() {
  const wood = 'color-mix(in srgb, var(--khaki) 78%, var(--brown) 22%)'
  const panel = 'color-mix(in srgb, var(--surface) 78%, var(--khaki) 22%)'
  const ground = 'color-mix(in srgb, var(--season) 45%, var(--surface) 55%)'
  const seam = 'color-mix(in srgb, var(--ink-line) 20%, transparent)'

  return (
    <div
      data-room-layer="gallery"
      className="pointer-events-none absolute top-[38%] left-[calc(50%_+_35.5rem)] hidden w-[clamp(118px,9.5vw,196px)] opacity-85 min-[1440px]:block" /* logical-css-ignore: decorative room art uses physical coords (contracts/room-dom.md §2) */
    >
      <svg viewBox="0 0 300 380" shapeRendering="geometricPrecision" aria-hidden="true" focusable="false" className="h-auto w-full select-none">
        {/* Wall clock */}
        <circle cx="72" cy="62" r="42" fill="var(--ink)" opacity="0.09" />
        <circle cx="70" cy="58" r="42" fill={panel} stroke="var(--ink-line)" strokeWidth="2.4" />
        <circle cx="70" cy="58" r="35" fill="none" stroke={seam} strokeWidth="2" />
        <line x1="70" y1="26" x2="70" y2="33" stroke="var(--ink-line)" strokeWidth="2.2" strokeLinecap="round" />
        <line x1="70" y1="83" x2="70" y2="90" stroke="var(--ink-line)" strokeWidth="2.2" strokeLinecap="round" />
        <line x1="38" y1="58" x2="45" y2="58" stroke="var(--ink-line)" strokeWidth="2.2" strokeLinecap="round" />
        <line x1="95" y1="58" x2="102" y2="58" stroke="var(--ink-line)" strokeWidth="2.2" strokeLinecap="round" />
        <line x1="70" y1="58" x2="70" y2="39" stroke="var(--ink-line)" strokeWidth="2.4" strokeLinecap="round" />
        <line x1="70" y1="58" x2="83" y2="65" stroke="var(--ink-line)" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="70" cy="58" r="2.8" fill="var(--ink-line)" />
        {/* Framed print: landscape */}
        <rect x="153" y="20" width="96" height="76" rx="4" fill="var(--ink)" opacity="0.09" />
        <rect x="150" y="16" width="96" height="76" rx="4" fill={wood} stroke="var(--ink-line)" strokeWidth="2.4" />
        <rect x="159" y="25" width="78" height="58" fill={panel} stroke="var(--ink-line)" strokeWidth="2" />
        <circle cx="216" cy="42" r="8" fill="var(--lamp)" stroke="var(--ink-line)" strokeWidth="1.8" />
        <path d="M161 64 Q180 50 194 58 Q210 66 235 54 L235 81 L161 81 Z" fill={ground} stroke="var(--ink-line)" strokeWidth="1.8" />
        {/* Framed print: code card */}
        <rect x="173" y="122" width="110" height="86" rx="4" fill="var(--ink)" opacity="0.09" />
        <rect x="170" y="118" width="110" height="86" rx="4" fill={wood} stroke="var(--ink-line)" strokeWidth="2.4" />
        <rect x="179" y="127" width="92" height="68" fill="var(--surface)" stroke="var(--ink-line)" strokeWidth="2" />
        <path d="M188 141 L204 141 M188 152 L222 152 M188 163 L212 163 M188 174 L229 174 M188 185 L198 185" stroke="var(--accent)" strokeWidth="3.4" strokeLinecap="round" />
        {/* Floating shelf with books + plant */}
        <path d="M64 300 L64 288 L74 300 Z" fill={wood} stroke="var(--ink-line)" strokeWidth="2" strokeLinejoin="round" />
        <path d="M196 300 L196 288 L206 300 Z" fill={wood} stroke="var(--ink-line)" strokeWidth="2" strokeLinejoin="round" />
        <rect x="58" y="248" width="14" height="46" rx="2" fill="var(--accent)" stroke="var(--ink-line)" strokeWidth="2" />
        <rect x="76" y="254" width="12" height="40" rx="2" fill={panel} stroke="var(--ink-line)" strokeWidth="2" />
        <path d="M92 294 L101 250 L112 253 L104 294 Z" fill="var(--season)" stroke="var(--ink-line)" strokeWidth="2" strokeLinejoin="round" />
        <rect x="118" y="256" width="13" height="38" rx="2" fill="color-mix(in srgb, var(--khaki) 70%, var(--ink) 30%)" stroke="var(--ink-line)" strokeWidth="2" />
        <path d="M178 294 Q166 276 172 268 Q180 278 178 294 Z" fill="var(--season)" stroke="var(--ink-line)" strokeWidth="1.8" className="studio-plant-sway" />
        <rect x="48" y="296" width="176" height="13" rx="4" fill={wood} stroke="var(--ink-line)" strokeWidth="2.4" />
      </svg>
    </div>
  )
}

/** Studio paneled door standing cleanly on the floorboards in the right gutter (`1440px+`). */
export function StudioRoomDoorLayer() {
  const wood = 'color-mix(in srgb, var(--khaki) 78%, var(--brown) 22%)'
  const panel = 'color-mix(in srgb, var(--surface) 78%, var(--khaki) 22%)'

  return (
    <div
      data-room-layer="door"
      className="pointer-events-none absolute bottom-[var(--room-floor-h)] left-[calc(50%_+_32.5rem)] hidden h-[clamp(210px,36vh,350px)] min-[1440px]:block" /* logical-css-ignore: decorative room art uses physical coords (contracts/room-dom.md §2) */
    >
      <svg viewBox="0 0 190 430" shapeRendering="geometricPrecision" aria-hidden="true" focusable="false" className="h-full w-auto select-none">
        <ellipse cx="95" cy="424" rx="80" ry="7" fill="var(--ink)" opacity="0.12" />
        <rect x="2" y="2" width="186" height="424" rx="8" fill={wood} stroke="var(--ink-line)" strokeWidth="2.5" />
        <rect x="16" y="16" width="158" height="396" rx="5" fill={panel} stroke="var(--ink-line)" strokeWidth="2.4" />
        <rect x="36" y="44" width="118" height="150" rx="6" fill={wood} opacity="0.35" stroke="var(--ink-line)" strokeWidth="2.2" />
        <rect x="36" y="226" width="118" height="150" rx="6" fill={wood} opacity="0.35" stroke="var(--ink-line)" strokeWidth="2.2" />
        <rect x="148" y="204" width="12" height="22" rx="3" fill={wood} stroke="var(--ink-line)" strokeWidth="2" />
        <circle cx="154" cy="215" r="7" fill="var(--lamp)" stroke="var(--ink-line)" strokeWidth="2.2" />
      </svg>
    </div>
  )
}
