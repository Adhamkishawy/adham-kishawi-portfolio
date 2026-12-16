import type { SeasonId } from '@/lib/seasons'

import { STAGE_HTML } from './StudioRoomStageHtml'

/**
 * T008 (US1, amended after Adham's 2026-12-12 review + floor restoration):
 * IN-FLOW studio room spanning the whole page (`position: absolute; inset: 0`).
 * `--room-floor-h` rises cleanly under `<SiteFooter>` so the wooden floorboards
 * and paneled wainscot frame the bottom of the page as the physical room floor
 * across mobile (`320px+`) and desktop (`1440px+`) without clipping links.
 */
export default function StudioRoomStage({ season }: { season: SeasonId }) {
  return (
    <div
      data-room-stage
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-[1] overflow-hidden [--room-floor-h:clamp(165px,22vh,190px)] [--room-wainscot-h:clamp(54px,7.5vh,84px)]"
      dangerouslySetInnerHTML={{ __html: STAGE_HTML[season] }}
    />
  )
}
