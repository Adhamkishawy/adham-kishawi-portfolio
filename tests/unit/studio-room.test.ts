import { describe, expect, it } from 'vitest'

import {
  PARALLAX_MAX_DISPLACEMENT_PX,
  ROOM_LAYERS,
  parallaxDisplacementPx,
  roomLayerById,
  type RoomLayerId,
} from '@/lib/studio-room'

describe('ROOM_LAYERS manifest (data-model.md §2, contracts/room-dom.md §2)', () => {
  it('contains exactly the contract layers (architecture B, in-flow)', () => {
    expect(ROOM_LAYERS.map((layer) => layer.id)).toEqual(['wall', 'ceiling', 'wainscot', 'floor'])
  })

  it('the gutter furniture stays removed (05-studio-day-direction §5, 2026-12-16)', () => {
    const ids = ROOM_LAYERS.map((layer) => layer.id as string)
    for (const removed of ['window', 'gallery', 'bookcase', 'door']) {
      expect(ids, removed).not.toContain(removed)
    }
  })

  it('every layer is RTL-invariant — room art is never mirrored (constitution II)', () => {
    for (const layer of ROOM_LAYERS) {
      expect(layer.rtlInvariant, layer.id).toBe(true)
    }
  })

  it('mood is always CSS-driven — no day/night duplication at the data level', () => {
    for (const layer of ROOM_LAYERS) {
      expect(layer.mood).toBe('css')
    }
  })

  it('parallax factors stay within 0..1 and displacement within the 24 px cap (research §5)', () => {
    for (const layer of ROOM_LAYERS) {
      expect(layer.parallax, layer.id).toBeGreaterThanOrEqual(0)
      expect(layer.parallax, layer.id).toBeLessThanOrEqual(1)
      expect(parallaxDisplacementPx(layer), layer.id).toBeLessThanOrEqual(
        PARALLAX_MAX_DISPLACEMENT_PX,
      )
    }
    expect(PARALLAX_MAX_DISPLACEMENT_PX).toBe(24)
  })

  it('only the floor carries a season slot (room-props) since the furniture removal', () => {
    const slotted = ROOM_LAYERS.filter((layer) => layer.seasonSlot !== null).map((layer) => [
      layer.id,
      layer.seasonSlot,
    ])
    expect(slotted).toEqual([['floor', 'room-props']])
  })

  it('roomLayerById resolves every id and rejects unknown ones', () => {
    for (const id of ROOM_LAYERS.map((layer) => layer.id) as RoomLayerId[]) {
      expect(roomLayerById(id).id).toBe(id)
    }
    expect(() => roomLayerById('chandelier' as RoomLayerId)).toThrow(/unknown room layer/)
  })
})
