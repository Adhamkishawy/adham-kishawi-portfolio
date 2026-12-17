/**
 * RoomLayer manifest (specs/005-studio-immersion/data-model.md §2,
 * contracts/room-dom.md §2, research.md §2 architecture B): the compile-time
 * description of every decorative band/piece in the in-flow studio room.
 *
 * - Mood is handled by CSS custom properties (`data-appearance` on <html>), so
 *   layers carry no day/night duplication here — `mood: 'css'` documents that.
 * - `seasonSlot` marks which pieces the `[data-season]` presets retint
 *   (room prop accents), matching Feature 003's contract. Since 2026-12-16
 *   only the floor carries a slot: the gutter furniture (window, gallery,
 *   bookcase, door) was removed (docs/rnd/05-studio-day-direction.md §5). The
 *   hero's own window keeps its season theme via `data-season-window` in
 *   StudioHero — that is not a room layer.
 * - `parallax` is a 0…1 differential rate factor; the US3 runtime multiplies
 *   it by PARALLAX_MAX_DISPLACEMENT_PX (≤ 24 px, research §5). 0 = scrolls
 *   exactly with the page.
 * - `rtlInvariant` is always true and enforced by a unit test: room art uses
 *   physical coordinates and is NEVER mirrored in Arabic (constitution II).
 */

export type RoomLayerId = 'wall' | 'wainscot' | 'ceiling' | 'floor'

export type RoomSeasonSlot = 'room-props'

export type RoomLayer = {
  id: RoomLayerId
  mood: 'css'
  seasonSlot: RoomSeasonSlot | null
  /** Differential rate factor, 0 (scrolls with the page) to 1 (fastest, capped). */
  parallax: number
  rtlInvariant: true
}

/** Hard cap on cumulative parallax displacement (research.md §5). */
export const PARALLAX_MAX_DISPLACEMENT_PX = 24

export const ROOM_LAYERS: readonly RoomLayer[] = [
  { id: 'wall', mood: 'css', seasonSlot: null, parallax: 0, rtlInvariant: true },
  { id: 'ceiling', mood: 'css', seasonSlot: null, parallax: 0.1, rtlInvariant: true },
  { id: 'wainscot', mood: 'css', seasonSlot: null, parallax: 0.05, rtlInvariant: true },
  { id: 'floor', mood: 'css', seasonSlot: 'room-props', parallax: 0.02, rtlInvariant: true },
] as const

export function roomLayerById(id: RoomLayerId): RoomLayer {
  const layer = ROOM_LAYERS.find((entry) => entry.id === id)
  if (layer === undefined) {
    throw new Error(`studio-room: unknown room layer "${id}"`)
  }
  return layer
}

/** Max displacement a layer may ever accumulate — the runtime clamps to this. */
export function parallaxDisplacementPx(layer: RoomLayer): number {
  return Math.min(layer.parallax, 1) * PARALLAX_MAX_DISPLACEMENT_PX
}
