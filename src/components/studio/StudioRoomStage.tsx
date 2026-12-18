import type { SeasonId } from '@/lib/seasons'

import { STAGE_HTML } from './StudioRoomStageHtml'

/**
 * T008 (US1, amended after Adham's 2026-12-12 review + compact floor alignment):
 * IN-FLOW studio room spanning the whole page (`position: absolute; inset: 0`).
 * `--room-floor-h` rises cleanly above the compact `<SiteFooter>` so the wooden
 * floorboards and thin wainscot frame the bottom of the page with zero baseboard
 * overlap across mobile (`320px+`) and desktop (`1440px+`).
 */
export default function StudioRoomStage({ season }: { season: SeasonId }) {
  return (
    <div
      data-room-stage
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-[1] overflow-hidden [--room-floor-h:clamp(156px,18.5vh,168px)] max-sm:[--room-floor-h:clamp(200px,25vh,220px)] [--room-wainscot-h:clamp(22px,3vh,32px)]"
      dangerouslySetInnerHTML={{ __html: STAGE_HTML[season] }}
    />
  )
}
