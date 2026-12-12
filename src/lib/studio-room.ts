/**
 * RoomLayer manifest (specs/005-studio-immersion/data-model.md §2,
 * contracts/room-dom.md §2, research.md §2/§5): the compile-time description of
 * every decorative band in the fixed studio room stage.
 *
 * - Mood is handled by CSS custom properties (`data-appearance` on <html>), so
 *   layers carry no day/night duplication here — `mood: 'css'` documents that.
 * - `seasonSlot` marks which layers the `[data-season]` presets retint
 *   (window view / room prop accents), matching Feature 003's four-layer contract.
 * - `parallax` is a 0…1 differential rate factor; the runtime multiplies it by
 *   PARALLAX_MAX_DISPLACEMENT_PX (≤ 24 px, research §5). 0 = pinned.
 * - `rtlInvariant` is always true and enforced by a unit test: room art uses
 *   physical coordinates and is NEVER mirrored in Arabic (constitution II).
 */

export type RoomLayerId = 'wall' | 'wainscot' | 'window' | 'door' | 'shelf' | 'floor'

export type RoomSeasonSlot = 'window' | 'room-props'

export type RoomLayer = {
  id: RoomLayerId
  mood: 'css'
  seasonSlot: RoomSeasonSlot | null
  /** Differential rate factor, 0 (pinned) to 1 (fastest, still capped). */
  parallax: number
  rtlInvariant: true
}

/** Hard cap on cumulative parallax displacement (research.md §5). */
export const PARALLAX_MAX_DISPLACEMENT_PX = 24

export const ROOM_LAYERS: readonly RoomLayer[] = [
  { id: 'wall', mood: 'css', seasonSlot: null, parallax: 0, rtlInvariant: true },
  { id: 'wainscot', mood: 'css', seasonSlot: null, parallax: 0.15, rtlInvariant: true },
  { id: 'window', mood: 'css', seasonSlot: 'window', parallax: 0.3, rtlInvariant: true },
  { id: 'door', mood: 'css', seasonSlot: null, parallax: 0.2, rtlInvariant: true },
  { id: 'shelf', mood: 'css', seasonSlot: 'room-props', parallax: 0.45, rtlInvariant: true },
  { id: 'floor', mood: 'css', seasonSlot: 'room-props', parallax: 0.6, rtlInvariant: true },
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
