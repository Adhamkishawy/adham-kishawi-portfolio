/**
 * Architectural studio room backdrop for the IN-FLOW stage
 * (contracts/room-dom.md §2, architecture B). Every coordinate is PHYSICAL
 * (`left`/`right`/`x`/`y`) so Arabic RTL mirrors page flow without mirroring
 * architectural framing (constitution II).
 *
 * Only the architecture remains: wall wash, ceiling trim, wainscot and the
 * floorboards under the footer. The free-floating flat line-art furniture
 * (window, gallery, bookcase, door) was removed on 2026-12-16 — it clashed
 * with the painted hero art (docs/rnd/05-studio-day-direction.md §5).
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

/** Painted skirting board, standing on the floor (globals.css → `.studio-room-wainscot`). */
export function StudioRoomWainscotBand() {
  return (
    <div
      data-room-layer="wainscot"
      className="studio-room-wainscot pointer-events-none absolute right-0 bottom-[var(--room-floor-h)] left-0 h-[var(--room-wainscot-h)]" /* logical-css-ignore: decorative room art uses physical coords (contracts/room-dom.md §2) */
    />
  )
}

/** Painted floorboards under the footer (globals.css → `.studio-room-floor`). */
export function StudioRoomFloorBand() {
  return (
    <div
      data-room-layer="floor"
      data-room-season-slot="room-props"
      className="studio-room-floor pointer-events-none absolute right-0 bottom-0 left-0 h-[var(--room-floor-h)]" /* logical-css-ignore: decorative room art uses physical coords (contracts/room-dom.md §2) */
    />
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
