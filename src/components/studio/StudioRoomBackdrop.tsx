import type { SeasonId } from '@/lib/seasons'

/**
 * T007 (US1, amended after Adham's 2026-12-12 review): the room's architecture
 * bands and anchored furniture for the IN-FLOW stage (contracts/room-dom.md §2,
 * architecture B). Every coordinate is PHYSICAL (`left`/`right`/`x`/`y`) so the
 * Arabic page mirrors layout only — never the art (constitution II).
 *
 * Anchoring rules (the review's core complaints, fixed):
 * - Wall scrolls WITH the page (`absolute inset-0` in the stage) — no floating.
 * - The floor band + wainscot are anchored to the PAGE bottom (not viewport).
 * - Furniture stands ON the floor (`bottom: var(--room-floor-h)`) or hangs ON
 *   the wall, each with a cel contact shadow (low-ink ellipse) — no levitation.
 * - Furniture lives ONLY in the content gutters (`--room-content-gutter`,
 *   xl+ where it is ≥ ~160px) — it can never sit behind text, pills or cards.
 * - The lamp logic is diegetic: day = idle dot, night = lit cone (the
 *   `.studio-lamp-glow` pattern; day opacity lowered in globals.css).
 *
 * Art direction: the cel-shaded language of `StudioPropArtwork` — flat fills,
 * `var(--ink-line)` outlines 2.2–2.5, hard-stop seam patterns for texture, no
 * gradient washes, no drop-shadow filters. Mood flips entirely via tokens.
 */

const INK = 'var(--ink-line)'

/** Painted wall trim (flips with the mood). */
const TRIM = 'color-mix(in srgb, var(--ink) 18%, var(--bg))'
/** Pale seasonal wainscot wash. */
const WAINSCOT = 'color-mix(in srgb, var(--season-soft) 62%, var(--surface) 38%)'
/** Warm painted floorboards. */
const FLOOR = 'color-mix(in srgb, color-mix(in srgb, var(--surface) 58%, var(--lamp) 42%) 85%, var(--ink) 15%)'
/** Painted wood for furniture. */
const WOOD = 'color-mix(in srgb, color-mix(in srgb, var(--surface) 60%, var(--lamp) 40%) 82%, var(--ink) 18%)'
/** Lighter painted panel inset. */
const PANEL = 'color-mix(in srgb, color-mix(in srgb, var(--surface) 74%, var(--lamp) 26%) 86%, var(--ink) 14%)'
/** Muted distant ground inside the window view. */
const GROUND = 'color-mix(in srgb, var(--season) 45%, var(--surface) 55%)'
/** Icy winter snow field. */
const SNOW = 'color-mix(in srgb, var(--surface) 72%, var(--season) 28%)'
/** Cel contact shadow under furniture bases. */
const SHADOW = 'var(--ink)'

/* Hard-stop seam hairlines (texture, not decorative gradients). */
const SEAM = 'color-mix(in srgb, var(--ink-line) 22%, transparent)'
const SEAM_SOFT = 'color-mix(in srgb, var(--ink-line) 12%, transparent)'

/* ------------------------------------------------------- architecture bands */

/** Wall wash: the page canvas stays `var(--bg)`; this adds only atmosphere. */
export function StudioRoomWallLayer() {
  return (
    <div
      data-room-layer="wall" /* logical-css-ignore: decorative room art uses physical coords (contracts/room-dom.md §2) */
      className="pointer-events-none absolute inset-0"
      style={{
        // Faint top darkening under the ceiling line + a whisper of side
        // shading: depth by light, not decoration (day-light from the window).
        backgroundImage: `linear-gradient(180deg, color-mix(in srgb, var(--ink) 6%, transparent) 0, transparent 120px), repeating-linear-gradient(90deg, transparent 0 279px, color-mix(in srgb, var(--ink) 3%, transparent) 279px 281px)`,
      }}
    />
  )
}

/** Wainscot band, running the full width just above the floor. */
export function StudioRoomWainscotBand() {
  return (
    <div
      data-room-layer="wainscot"
      className="pointer-events-none absolute right-0 bottom-[var(--room-floor-h)] left-0 h-[var(--room-wainscot-h)] border-t-[2.5px] border-ink-line" /* logical-css-ignore: decorative room art uses physical coords (contracts/room-dom.md §2) */
      style={{
        backgroundColor: WAINSCOT,
        backgroundImage: `repeating-linear-gradient(90deg, transparent 0 159px, ${SEAM_SOFT} 159px 161px)`,
      }}
    />
  )
}

/** Floorboards at the page bottom, meeting the wainscot with a baseboard. */
export function StudioRoomFloorBand() {
  return (
    <div
      data-room-layer="floor"
      data-room-season-slot="room-props"
      className="pointer-events-none absolute right-0 bottom-0 left-0 h-[var(--room-floor-h)]" /* logical-css-ignore: decorative room art uses physical coords (contracts/room-dom.md §2) */
      style={{
        backgroundColor: FLOOR,
        backgroundImage: [
          `repeating-linear-gradient(90deg, transparent 0 118px, ${SEAM} 118px 120px)`,
          `repeating-linear-gradient(90deg, transparent 0 118px, ${SEAM} 118px 120px)`,
          `linear-gradient(180deg, transparent calc(50% - 1px), ${SEAM} calc(50% - 1px) calc(50% + 1px), transparent calc(50% + 1px))`,
        ].join(', '),
        backgroundSize: '100% 51%, 100% 51%, 100% 100%',
        backgroundPosition: '0 0, 62px 100%, 0 0',
        backgroundRepeat: 'no-repeat, no-repeat, repeat',
      }}
    >
      <div
        className="absolute top-0 right-0 left-0 h-[clamp(9px,1.3vh,13px)] border-y-2" /* logical-css-ignore: decorative room art uses physical coords (contracts/room-dom.md §2) */
        style={{ backgroundColor: TRIM, borderColor: INK }}
      />
    </div>
  )
}

/** Crown line: the ceiling edge that makes the frame read "indoors". */
export function StudioRoomCeilingLine() {
  return (
    <div
      data-room-layer="ceiling"
      className="pointer-events-none absolute top-0 right-0 left-0 h-[clamp(8px,1.1vh,12px)] border-b-[2.5px]" /* logical-css-ignore: decorative room art uses physical coords (contracts/room-dom.md §2) */
      style={{ backgroundColor: TRIM, borderColor: INK }}
    />
  )
}

/* ----------------------------------------------------------------- window --- */

function WindowViewArt({ season }: { season: SeasonId }) {
  switch (season) {
    case 'winter':
      return (
        <g>
          {/* Daylight winter sky + gentle morning sun; Night view swaps to crescent & stars */}
          <g className="studio-day-only">
            <rect x="24" y="24" width="152" height="208" fill="#CFE2F2" />
            <circle cx="136" cy="64" r="14" fill="#F4D37D" stroke={INK} strokeWidth="2" />
            <path d="M44 78 Q58 66 74 76 Q88 68 96 80 L40 80 Z" fill="#FFFFFF" opacity="0.88" />
          </g>
          <g className="studio-night-only">
            <rect x="24" y="24" width="152" height="208" fill="#1F3247" />
            <circle cx="138" cy="66" r="12" fill="var(--lamp)" stroke={INK} strokeWidth="2" />
            <circle cx="133" cy="61" r="10" fill="#1F3247" />
            <circle cx="52" cy="92" r="2.6" fill="#FFFFFF" opacity="0.85" />
            <circle cx="84" cy="112" r="2.2" fill="#FFFFFF" opacity="0.75" />
            <circle cx="118" cy="86" r="2" fill="#FFFFFF" opacity="0.85" />
            <circle cx="66" cy="132" r="2.2" fill="#FFFFFF" opacity="0.75" />
            <circle cx="146" cy="128" r="2.6" fill="#FFFFFF" opacity="0.85" />
          </g>
          <path d="M24 176 L176 176 L176 232 L24 232 Z" fill={SNOW} />
          <path
            d="M28 184 L54 184 L54 160 L78 160 L78 184 L110 184 L110 152 L130 152 L130 184 L152 184 L152 168 L172 168 L172 196 L28 196 Z"
            fill={GROUND}
          />
        </g>
      )
    case 'spring':
      return (
        <g>
          <rect x="24" y="24" width="152" height="208" fill="var(--season-soft)" />
          <path d="M24 178 Q100 158 176 174 L176 232 L24 232 Z" fill={GROUND} />
          <circle cx="140" cy="64" r="13" fill="var(--lamp)" stroke={INK} strokeWidth="2" />
          <path d="M24 84 Q62 74 96 100" fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="56" cy="78" r="6.5" fill="var(--surface)" stroke={INK} strokeWidth="2" />
          <circle cx="82" cy="88" r="7.5" fill="var(--surface)" stroke={INK} strokeWidth="2" />
          <circle cx="70" cy="100" r="4.5" fill="var(--season)" stroke={INK} strokeWidth="2" />
        </g>
      )
    case 'summer':
      return (
        <g>
          <rect x="24" y="24" width="152" height="208" fill="var(--season-soft)" />
          <circle cx="132" cy="70" r="20" fill="var(--lamp)" stroke={INK} strokeWidth="2" />
          <circle cx="132" cy="70" r="13" fill="var(--surface)" opacity="0.55" />
          <path d="M24 186 L64 168 L112 180 L176 162 L176 232 L24 232 Z" fill={GROUND} />
          <path d="M34 44 L78 44" stroke="var(--lamp)" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M34 58 L70 58" stroke="var(--lamp)" strokeWidth="3.5" strokeLinecap="round" />
        </g>
      )
    case 'autumn':
      return (
        <g>
          <rect x="24" y="24" width="152" height="208" fill="var(--season-soft)" />
          <path d="M24 172 Q100 150 176 168 L176 232 L24 232 Z" fill={GROUND} />
          <circle cx="60" cy="82" r="14" fill="var(--lamp)" stroke={INK} strokeWidth="2" />
          <ellipse cx="118" cy="66" rx="6.5" ry="3.6" transform="rotate(-24 118 66)" fill="var(--season)" stroke={INK} strokeWidth="1.8" />
          <ellipse cx="146" cy="92" rx="5.5" ry="3.2" transform="rotate(18 146 92)" fill="var(--season)" stroke={INK} strokeWidth="1.8" />
          <ellipse cx="94" cy="104" rx="5.5" ry="3.2" transform="rotate(-12 94 104)" fill="var(--season)" stroke={INK} strokeWidth="1.8" />
        </g>
      )
    case 'default':
    default:
      return (
        <g>
          <rect x="24" y="24" width="152" height="208" fill="var(--season-soft)" />
          <path
            d="M24 184 L48 184 L48 162 L72 162 L72 184 L104 184 L104 156 L128 156 L128 184 L152 184 L152 170 L176 170 L176 232 L24 232 Z"
            fill={GROUND}
          />
          <circle cx="60" cy="78" r="12" fill="var(--surface)" />
          <path d="M112 70 Q126 60 140 70 Q154 64 162 74 L108 74 Z" fill="var(--surface)" />
          <circle cx="146" cy="112" r="9" fill="var(--lamp)" stroke={INK} strokeWidth="2" />
        </g>
      )
  }
}

/**
 * The framed studio window, HANGING on the left gutter wall. Anchored OUTSIDE
 * the WIDEST content column (`right: calc(50% + 34.75rem)` clears the hero's
 * max-w-68rem by three quarters of a rem), so it can only ever live in the
 * true gutter — never behind the H1 or any text (T028's layout matrix guards
 * exactly this). Visible from 1440px up.
 */
export function StudioRoomWindowLayer({ season }: { season: SeasonId }) {
  return (
    <div
      data-room-layer="window"
      data-room-season-slot="window"
      /* T028 fix (2026-12-13): the anchor must clear the WIDEST content column
         (the hero's max-w-68rem → half = 34rem), not the inner pages' 60rem —
         at 31.5rem the window's right edge cut 40px into the H1's box at
         1920px (caught by the layout furniture-never-behind-text matrix).
         34.75rem keeps 12px clearance at 1920 and stays fully on-screen from
         1440px up via the narrower low-end clamp. */
      className="pointer-events-none absolute top-[clamp(186px,21vh,244px)] right-[calc(50%_+_35rem)] hidden w-[clamp(124px,10vw,168px)] min-[1440px]:block" /* logical-css-ignore: decorative room art uses physical coords (contracts/room-dom.md §2) */
    >
      <svg viewBox="0 0 200 264" shapeRendering="geometricPrecision" aria-hidden="true" focusable="false" className="h-auto w-full select-none">
        <rect x="4" y="254" width="192" height="7" rx="3.5" fill={SHADOW} opacity="0.12" />
        <rect x="0" y="244" width="200" height="16" rx="5" fill={WOOD} stroke={INK} strokeWidth="2.4" />
        <rect x="6" y="6" width="188" height="244" rx="10" fill={WOOD} stroke={INK} strokeWidth="2.5" />
        <rect x="18" y="18" width="164" height="220" rx="6" fill={PANEL} stroke={INK} strokeWidth="2.4" />
        <WindowViewArt season={season} />
        <rect x="24" y="24" width="152" height="5" fill={SHADOW} opacity="0.12" />
        <rect x="24" y="24" width="152" height="208" fill="none" stroke={INK} strokeWidth="2.2" />
        <line x1="100" y1="24" x2="100" y2="232" stroke={INK} strokeWidth="2.5" />
        <line x1="24" y1="128" x2="176" y2="128" stroke={INK} strokeWidth="2.5" />
      </svg>
    </div>
  )
}

/* --------------------------------------------------------------- bookcase --- */

/** One titled spine — face-OUT display books carry readable real titles. */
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
  /** One line, or two lines for long titles. */
  title: string | [string, string]
  author: string
  fill: string
}) {
  const cx = x + w / 2 + 2
  return (
    <g fontFamily="var(--font-body-arabic)">
      <rect x={x} y={y} width={w} height={h} rx="3" fill={fill} stroke={INK} strokeWidth="2.4" />
      <rect x={x} y={y} width="5.5" height={h} rx="3" fill={INK} opacity="0.16" />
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

/** A run of plain decorative spines (bands, not text — real libraries are mostly untitled at a glance). */
function SpineRun({ x, top, bottom }: { x: number; top: number; bottom: number }) {
  const spines: Array<{ w: number; h: number; fill: string; lean?: boolean }> = [
    { w: 13, h: 54, fill: 'var(--accent)' },
    { w: 11, h: 48, fill: PANEL },
    { w: 14, h: 58, fill: 'var(--season)' },
    { w: 12, h: 50, fill: 'color-mix(in srgb, var(--khaki) 70%, var(--ink) 30%)' },
    { w: 13, h: 56, fill: PANEL },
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
          stroke={INK}
          strokeWidth="2"
          strokeLinejoin="round"
        />,
      )
      cursor += s.w + 3
    } else {
      parts.push(<rect key={i} x={cursor} y={y} width={s.w} height={s.h} rx="2" fill={s.fill} stroke={INK} strokeWidth="2" />)
      // Classic cel spine bands
      parts.push(
        <line key={`b${i}`} x1={cursor + 2.5} y1={y + 7} x2={cursor + s.w - 2.5} y2={y + 7} stroke={INK} strokeWidth="1.6" opacity="0.55" />,
      )
      cursor += s.w + 2.5
    }
  }
  return <g>{parts}</g>
}

/**
 * Adham's library — a tall bookcase STANDING ON THE FLOOR in the left gutter
 * by the door (his request, 2026-12-12: a reader's studio shows real books).
 *
 * Real, verified content only (constitution VII):
 * - Face-out: «يوتوبيا» and «ما وراء الطبيعة» — Ahmed Khaled Tawfik's two
 *   most iconic works.
 * - Flat stacked spines carry the psychology authors he named (محمد طه،
 *   يوسف الحسني) — author names only until he confirms exact titles; no
 *   invented titles, ever.
 * - The rest of the spines stay untitled bands — how a real shelf reads.
 */
export function StudioRoomBookcaseLayer() {
  return (
    <div
      data-room-layer="bookcase"
      data-room-season-slot="room-props"
      className="pointer-events-none absolute bottom-[var(--room-floor-h)] right-[calc(50%_+_32.5rem)] hidden w-[clamp(172px,12.5vw,248px)] min-[1440px]:block" /* logical-css-ignore: decorative room art uses physical coords (contracts/room-dom.md §2) */
    >
      <svg viewBox="0 0 300 640" shapeRendering="geometricPrecision" aria-hidden="true" focusable="false" className="h-auto w-full select-none">
        {/* Contact shadow where the case meets the boards */}
        <ellipse cx="150" cy="634" rx="132" ry="9" fill={SHADOW} opacity="0.12" />
        {/* Case shell */}
        <rect x="12" y="8" width="276" height="620" rx="9" fill={WOOD} stroke={INK} strokeWidth="2.6" />
        <rect x="24" y="20" width="252" height="596" rx="5" fill={PANEL} stroke={INK} strokeWidth="2.2" />

        {/* Shelf 1 (top): a mug of coffee (the footer's cup lives here too) + small plant */}
        <line x1="24" y1="118" x2="276" y2="118" stroke={INK} strokeWidth="2.4" />
        <g>
          <path d="M196 82 L226 82 L222 104 L200 104 Z" fill="#B96846" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M226 86 Q238 92 226 99" fill="none" stroke={INK} strokeWidth="2.2" />
          <path d="M211 82 Q198 66 204 58 Q213 68 211 82 Z" fill="var(--season)" stroke={INK} strokeWidth="2" className="studio-plant-sway" />
        </g>
        <SpineRun x={36} top={20} bottom={116} />

        {/* Shelf 2: face-out display — يوتوبيا + ما وراء الطبيعة */}
        <line x1="24" y1="238" x2="276" y2="238" stroke={INK} strokeWidth="2.4" />
        <FaceOutBook x={36} y={128} w={62} h={102} title="يوتوبيا" author="أحمد خالد توفيق" fill="var(--accent)" />
        <FaceOutBook x={110} y={128} w={62} h={102} title={['ما وراء', 'الطبيعة']} author="أحمد خالد توفيق" fill="var(--season)" />
        <SpineRun x={186} top={128} bottom={236} />

        {/* Shelf 3: full run */}
        <line x1="24" y1="358" x2="276" y2="358" stroke={INK} strokeWidth="2.4" />
        <SpineRun x={36} top={248} bottom={356} />

        {/* Shelf 4: the psychology corner — real, verified titles resting on the
            478 line (Adham's picks, 2026-12-12): «علاقات خطرة» by Dr. Mohamed
            Taha (bestseller — Arabic Wikipedia + Amazon ISBN 9789776549180) and
            Dr. Yousef Al-Hasany's «عقدك النفسية سجنك الأبدي» + «قوانين
            التحرر من الصراع». */}
        <line x1="24" y1="478" x2="276" y2="478" stroke={INK} strokeWidth="2.4" />
        <g fontFamily="var(--font-body-arabic)">
          <rect x="44" y="446" width="104" height="16" rx="2" fill="var(--season)" stroke={INK} strokeWidth="2" />
          <text x="96" y="458" direction="rtl" textAnchor="middle" fontSize="7.5" fill="var(--on-season)">د. محمد طه — علم النفس</text>
          <rect x="36" y="462" width="112" height="16" rx="2" fill="var(--accent)" stroke={INK} strokeWidth="2" />
          <text x="92" y="474" direction="rtl" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--on-accent)">علاقات خطرة</text>
          <rect x="168" y="446" width="104" height="16" rx="2" fill="var(--season)" stroke={INK} strokeWidth="2" />
          <text x="220" y="458" direction="rtl" textAnchor="middle" fontSize="7.5" fill="var(--on-season)">قوانين التحرر من الصراع</text>
          <rect x="160" y="462" width="112" height="16" rx="2" fill="var(--accent)" stroke={INK} strokeWidth="2" />
          <text x="216" y="474" direction="rtl" textAnchor="middle" fontSize="7" fontWeight="700" fill="var(--on-accent)">عقدك النفسية سجنك الأبدي</text>
        </g>

        {/* Shelf 5 (bottom): dense run resting on the 598 line */}
        <line x1="24" y1="598" x2="276" y2="598" stroke={INK} strokeWidth="2.4" />
        <SpineRun x={40} top={486} bottom={596} />
        <rect x="12" y="614" width="276" height="14" rx="4" fill={WOOD} stroke={INK} strokeWidth="2.6" />
      </svg>
    </div>
  )
}

/* ---------------------------------------------------------------- gallery --- */

/**
 * Mid-page wall dressing (the review's "bald middle"): a HUNG cluster on the
 * right wall between hero and footer — clock, two framed prints, and a small
 * floating shelf of books. Hung items need no floor contact; the shelf
 * brackets anchor it to the wall. Same gutter rule as the other furniture.
 */
export function StudioRoomGalleryLayer() {
  return (
    <div
      data-room-layer="gallery"
      /* T028 fix (2026-12-13): mid-page pieces must clear the WIDEST content
         column (the hero's 68rem half = 34rem) — at 31rem the cluster cut
         48px into the RTL intent chips (whose column mirrors to this side).
         Same 34.75rem anchor as the window, with a narrower low-end clamp so
         it stays whole from 1440px up. */
      className="pointer-events-none absolute top-[35%] left-[calc(50%_+_34.75rem)] hidden w-[clamp(132px,10.5vw,210px)] min-[1440px]:block" /* logical-css-ignore: decorative room art uses physical coords (contracts/room-dom.md §2) */
    >
      <svg viewBox="0 0 300 380" shapeRendering="geometricPrecision" aria-hidden="true" focusable="false" className="h-auto w-full select-none">
        {/* Wall clock */}
        <circle cx="72" cy="62" r="42" fill={SHADOW} opacity="0.09" />
        <circle cx="70" cy="58" r="42" fill={PANEL} stroke={INK} strokeWidth="2.4" />
        <circle cx="70" cy="58" r="35" fill="none" stroke={SEAM} strokeWidth="2" />
        <line x1="70" y1="26" x2="70" y2="33" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
        <line x1="70" y1="83" x2="70" y2="90" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
        <line x1="38" y1="58" x2="45" y2="58" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
        <line x1="95" y1="58" x2="102" y2="58" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
        <line x1="70" y1="58" x2="70" y2="39" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
        <line x1="70" y1="58" x2="83" y2="65" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="70" cy="58" r="2.8" fill={INK} />
        {/* Framed print: the little landscape */}
        <rect x="153" y="20" width="96" height="76" rx="4" fill={SHADOW} opacity="0.09" />
        <rect x="150" y="16" width="96" height="76" rx="4" fill={WOOD} stroke={INK} strokeWidth="2.4" />
        <rect x="159" y="25" width="78" height="58" fill={PANEL} stroke={INK} strokeWidth="2" />
        <circle cx="216" cy="42" r="8" fill="var(--lamp)" stroke={INK} strokeWidth="1.8" />
        <path d="M161 64 Q180 50 194 58 Q210 66 235 54 L235 81 L161 81 Z" fill={GROUND} stroke={INK} strokeWidth="1.8" />
        {/* Framed print: the snippet */}
        <rect x="173" y="122" width="110" height="86" rx="4" fill={SHADOW} opacity="0.09" />
        <rect x="170" y="118" width="110" height="86" rx="4" fill={WOOD} stroke={INK} strokeWidth="2.4" />
        <rect x="179" y="127" width="92" height="68" fill="var(--surface)" stroke={INK} strokeWidth="2" />
        <path d="M188 141 L204 141 M188 152 L222 152 M188 163 L212 163 M188 174 L229 174 M188 185 L198 185" stroke="var(--accent)" strokeWidth="3.4" strokeLinecap="round" />
        {/* Small floating shelf with books + tiny plant */}
        <path d="M64 300 L64 288 L74 300 Z" fill={WOOD} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        <path d="M196 300 L196 288 L206 300 Z" fill={WOOD} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        <rect x="58" y="248" width="14" height="46" rx="2" fill="var(--accent)" stroke={INK} strokeWidth="2" />
        <rect x="76" y="254" width="12" height="40" rx="2" fill={PANEL} stroke={INK} strokeWidth="2" />
        <path d="M92 294 L101 250 L112 253 L104 294 Z" fill="var(--season)" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        <rect x="118" y="256" width="13" height="38" rx="2" fill="color-mix(in srgb, var(--khaki) 70%, var(--ink) 30%)" stroke={INK} strokeWidth="2" />
        <path d="M178 294 Q166 276 172 268 Q180 278 178 294 Z" fill="var(--season)" stroke={INK} strokeWidth="1.8" className="studio-plant-sway" />
        <rect x="48" y="296" width="176" height="13" rx="4" fill={WOOD} stroke={INK} strokeWidth="2.4" />
      </svg>
    </div>
  )
}

/* ------------------------------------------------------------------- door --- */

/** The studio door, STANDING on the floor in the right gutter (1440px+). */
export function StudioRoomDoorLayer() {
  return (
    <div
      data-room-layer="door"
      className="pointer-events-none absolute bottom-[var(--room-floor-h)] left-[calc(50%_+_32.5rem)] hidden h-[clamp(216px,40vh,390px)] min-[1440px]:block" /* logical-css-ignore: decorative room art uses physical coords (contracts/room-dom.md §2) */
    >
      <svg viewBox="0 0 190 430" shapeRendering="geometricPrecision" aria-hidden="true" focusable="false" className="h-full w-auto select-none">
        <ellipse cx="95" cy="424" rx="80" ry="7" fill={SHADOW} opacity="0.12" />
        <rect x="2" y="2" width="186" height="424" rx="8" fill={WOOD} stroke={INK} strokeWidth="2.5" />
        <rect x="16" y="16" width="158" height="396" rx="5" fill={PANEL} stroke={INK} strokeWidth="2.4" />
        <rect x="36" y="44" width="118" height="150" rx="6" fill={WOOD} opacity="0.35" stroke={INK} strokeWidth="2.2" />
        <rect x="36" y="226" width="118" height="150" rx="6" fill={WOOD} opacity="0.35" stroke={INK} strokeWidth="2.2" />
        <rect x="148" y="204" width="12" height="22" rx="3" fill={WOOD} stroke={INK} strokeWidth="2" />
        <circle cx="154" cy="215" r="7" fill="var(--lamp)" stroke={INK} strokeWidth="2.2" />
      </svg>
    </div>
  )
}
