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
