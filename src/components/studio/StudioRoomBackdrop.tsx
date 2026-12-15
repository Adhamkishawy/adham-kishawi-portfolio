import type { SeasonId } from '@/lib/seasons'

/**
 * Architectural studio room backdrop for the IN-FLOW stage
 * (contracts/room-dom.md §2, architecture B). Every coordinate is PHYSICAL
 * (`left`/`right`/`x`/`y`) so Arabic RTL mirrors page flow without mirroring
 * architectural framing (constitution II).
 *
 * Upgraded during `feat/awwwards-studio-overhaul` from blocky vector furniture
 * to quiet architectural drafting layers (`opacity-[0.06]` gutter registration
 * marks + calm dado/floor bands), letting the illustrated hero scene and
 * editorial typography lead without visual noise.
 */

/* ------------------------------------------------------- architecture bands */

/** Wall wash: keeps the page canvas warm and adds subtle top daylight atmosphere. */
export function StudioRoomWallLayer() {
  return (
    <div
      data-room-layer="wall" /* logical-css-ignore: decorative room art uses physical coords (contracts/room-dom.md §2) */
      className="studio-paper-grain pointer-events-none absolute inset-0"
      style={{
        backgroundImage:
          'radial-gradient(ellipse 80% 34% at 50% 0%, color-mix(in srgb, var(--surface) 55%, transparent) 0%, transparent 100%)',
      }}
    />
  )
}

/** Lower-wall dado zone: subtle tonal warmth anchored above the floor band. */
export function StudioRoomWainscotBand() {
  return (
    <div
      data-room-layer="wainscot"
      className="pointer-events-none absolute right-0 bottom-[var(--room-floor-h)] left-0 h-[var(--room-wainscot-h)] border-t" /* logical-css-ignore: decorative room art uses physical coords (contracts/room-dom.md §2) */
      style={{
        borderColor: 'color-mix(in srgb, var(--ink) 10%, transparent)',
        backgroundColor: 'color-mix(in srgb, var(--surface) 44%, var(--bg) 56%)',
      }}
    />
  )
}

/** Floor plane at page bottom meeting the footer cleanly. */
export function StudioRoomFloorBand() {
  return (
    <div
      data-room-layer="floor"
      data-room-season-slot="room-props"
      className="pointer-events-none absolute right-0 bottom-0 left-0 h-[var(--room-floor-h)]" /* logical-css-ignore: decorative room art uses physical coords (contracts/room-dom.md §2) */
      style={{
        backgroundColor: 'color-mix(in srgb, var(--surface) 28%, var(--bg) 72%)',
      }}
    >
      <div
        className="absolute top-0 right-0 left-0 h-[4px] border-y" /* logical-css-ignore: decorative room art uses physical coords (contracts/room-dom.md §2) */
        style={{
          backgroundColor: 'color-mix(in srgb, var(--ink) 5%, transparent)',
          borderColor: 'color-mix(in srgb, var(--ink) 14%, transparent)',
        }}
      />
    </div>
  )
}

/** Ceiling datum hairline across the top of the frame. */
export function StudioRoomCeilingLine() {
  return (
    <div
      data-room-layer="ceiling"
      className="pointer-events-none absolute top-0 right-0 left-0 h-[3px] border-b" /* logical-css-ignore: decorative room art uses physical coords (contracts/room-dom.md §2) */
      style={{
        backgroundColor: 'color-mix(in srgb, var(--ink) 4%, transparent)',
        borderColor: 'color-mix(in srgb, var(--ink) 12%, transparent)',
      }}
    />
  )
}

/* ----------------------------------------------------- subtle gutter marks */

/** Quiet architectural window datum mark in the outer upper gutter (`1440px+`). */
export function StudioRoomWindowLayer({ season }: { season: SeasonId }) {
  return (
    <div
      data-room-layer="window"
      data-room-season-slot="window"
      data-season-tone={season}
      className="pointer-events-none absolute top-[clamp(186px,21vh,244px)] right-[calc(50%_+_35.5rem)] hidden w-[clamp(100px,8vw,136px)] opacity-[0.025] min-[1440px]:block" /* logical-css-ignore: decorative room art uses physical coords (contracts/room-dom.md §2) */
    >
      <svg viewBox="0 0 120 140" shapeRendering="geometricPrecision" aria-hidden="true" focusable="false" className="h-auto w-full select-none">
        <g stroke="var(--ink)" strokeWidth="1.25" fill="none">
          <rect x="8" y="8" width="104" height="124" rx="2" />
          <line x1="60" y1="8" x2="60" y2="132" strokeDasharray="3 4" />
          <line x1="8" y1="70" x2="112" y2="70" strokeDasharray="3 4" />
          <circle cx="60" cy="70" r="18" />
        </g>
      </svg>
    </div>
  )
}

/** Minimalist drafting elevation mark in the lower-left outer gutter (`1440px+`). */
export function StudioRoomBookcaseLayer() {
  return (
    <div
      data-room-layer="bookcase"
      data-room-season-slot="room-props"
      className="pointer-events-none absolute bottom-[var(--room-floor-h)] right-[calc(50%_+_35.5rem)] hidden w-[clamp(110px,8vw,148px)] opacity-[0.025] min-[1440px]:block" /* logical-css-ignore: decorative room art uses physical coords (contracts/room-dom.md §2) */
    >
      <svg viewBox="0 0 120 220" shapeRendering="geometricPrecision" aria-hidden="true" focusable="false" className="h-auto w-full select-none">
        <g stroke="var(--ink)" strokeWidth="1.25" fill="none">
          <rect x="12" y="10" width="96" height="200" rx="2" />
          <line x1="12" y1="76" x2="108" y2="76" />
          <line x1="12" y1="142" x2="108" y2="142" />
          <path d="M24 76 V38 H38 V76 M44 76 V44 H56 V76" />
        </g>
      </svg>
    </div>
  )
}

/** Minimalist mid-page proportion mark in the outer right gutter (`1440px+`). */
export function StudioRoomGalleryLayer() {
  return (
    <div
      data-room-layer="gallery"
      className="pointer-events-none absolute top-[35%] left-[calc(50%_+_35.5rem)] hidden w-[clamp(100px,8vw,140px)] opacity-[0.025] min-[1440px]:block" /* logical-css-ignore: decorative room art uses physical coords (contracts/room-dom.md §2) */
    >
      <svg viewBox="0 0 120 160" shapeRendering="geometricPrecision" aria-hidden="true" focusable="false" className="h-auto w-full select-none">
        <g stroke="var(--ink)" strokeWidth="1.25" fill="none">
          <circle cx="40" cy="40" r="24" />
          <path d="M40 16 V64 M16 40 H64" strokeDasharray="2 3" />
          <rect x="52" y="76" width="56" height="68" rx="2" />
        </g>
      </svg>
    </div>
  )
}

/** Minimalist vertical framing jamb rule in the lower-right outer gutter (`1440px+`). */
export function StudioRoomDoorLayer() {
  return (
    <div
      data-room-layer="door"
      className="pointer-events-none absolute bottom-[var(--room-floor-h)] left-[calc(50%_+_35.5rem)] hidden h-[clamp(160px,24vh,260px)] opacity-[0.025] min-[1440px]:block" /* logical-css-ignore: decorative room art uses physical coords (contracts/room-dom.md §2) */
    >
      <svg viewBox="0 0 100 220" shapeRendering="geometricPrecision" aria-hidden="true" focusable="false" className="h-full w-auto select-none">
        <g stroke="var(--ink)" strokeWidth="1.25" fill="none">
          <rect x="10" y="10" width="80" height="206" rx="2" />
          <rect x="22" y="24" width="56" height="80" rx="1" />
          <rect x="22" y="118" width="56" height="80" rx="1" />
        </g>
      </svg>
    </div>
  )
}
