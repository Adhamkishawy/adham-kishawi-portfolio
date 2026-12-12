import type { ComponentType } from 'react'

import type { SeasonId } from '@/lib/seasons'

import {
  StudioRoomBookcaseLayer,
  StudioRoomCeilingLine,
  StudioRoomDoorLayer,
  StudioRoomFloorBand,
  StudioRoomGalleryLayer,
  StudioRoomWallLayer,
  StudioRoomWainscotBand,
  StudioRoomWindowLayer,
} from './StudioRoomBackdrop'

/**
 * T008 (US1, amended after Adham's 2026-12-12 review): the studio room is
 * IN-FLOW, not viewport-fixed. The stage is `position: absolute; inset: 0`
 * inside a relative wrapper around the whole page, so it spans exactly the
 * rendered document height — the wall scrolls WITH the content and the floor
 * meets the footer. Scrolling reads as walking along the studio wall
 * (research.md §2, architecture B).
 *
 * Anchoring model (contracts/room-dom.md §2): furniture pieces are absolutely
 * placed along the page (vh-sized, %-positioned) in the content gutters
 * (xl+ only, where the gutters are ≥ 160px) with contact shadows — nothing
 * floats and nothing sits behind text. Mobile keeps the architecture bands
 * (ceiling line, wall, wainscot, floor) and nothing else, so collisions are
 * impossible by construction.
 *
 * Purely decorative, forever: `aria-hidden`, `pointer-events: none` on the
 * stage and every layer, zero client JS, mood and season via CSS custom
 * properties (the `.studio-lamp-glow` technique applied to architecture).
 */
type LayerArt = ComponentType<{ season: SeasonId }>

/** Full-height architecture bands (wall wash → wainscot → floor, in order). */
const BANDS: ReadonlyArray<[string, LayerArt]> = [
  ['wall', StudioRoomWallLayer],
  ['wainscot', StudioRoomWainscotBand],
  ['floor', StudioRoomFloorBand],
  ['ceiling', StudioRoomCeilingLine],
]

/** Anchored furniture, painting order back-to-front. */
const FURNITURE: ReadonlyArray<[string, LayerArt]> = [
  ['window', StudioRoomWindowLayer],
  ['gallery', StudioRoomGalleryLayer],
  ['bookcase', StudioRoomBookcaseLayer],
  ['door', StudioRoomDoorLayer],
]

export default function StudioRoomStage({ season }: { season: SeasonId }) {
  return (
    <div
      data-room-stage
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-[1] overflow-hidden [--room-floor-h:clamp(72px,15vh,168px)] [--room-wainscot-h:clamp(56px,12vh,132px)]"
    >
      {BANDS.map(([id, Band]) => (
        <Band key={id} season={season} />
      ))}
      {FURNITURE.map(([id, Piece]) => (
        <Piece key={id} season={season} />
      ))}
    </div>
  )
}
