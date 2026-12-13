import type { SeasonId } from '@/lib/seasons'

import { STAGE_HTML } from './StudioRoomStageHtml'

/**
 * T008 (US1, amended after Adham's 2026-12-12 review): the studio room is
 * IN-FLOW, not viewport-fixed. The stage is `position: absolute; inset: 0`
 * inside a relative wrapper around the whole page, so it spans exactly the
 * rendered document height — the wall scrolls WITH the content and the floor
 * meets the footer. Scrolling reads as walking along the studio wall
 * (research.md §2, architecture B).
 *
 * T031 perf amendment (2026-12-13): the stage markup ships as PRE-RENDERED
 * HTML strings (scripts/generate-room-html.tsx regenerates them from
 * StudioRoomBackdrop) embedded via dangerouslySetInnerHTML. React never
 * serializes ~150 decorative SVG nodes into the Flight payload (they cost
 * ~40 KB there) and never reconciles them during hydration — the Lighthouse
 * TBT regression on the preview traced exactly to that hydration task.
 * The rendered DOM is byte-identical to the JSX version; us1-room.spec
 * asserts the layer/attribute contract on the resulting DOM.
 *
 * Purely decorative, forever: `aria-hidden`, `pointer-events: none` on the
 * stage and every layer, zero client JS, mood and season via CSS custom
 * properties (the `.studio-lamp-glow` technique applied to architecture).
 */
export default function StudioRoomStage({ season }: { season: SeasonId }) {
  return (
    <div
      data-room-stage
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-[1] overflow-hidden [--room-floor-h:clamp(72px,15vh,168px)] [--room-wainscot-h:clamp(56px,12vh,132px)]"
      dangerouslySetInnerHTML={{ __html: STAGE_HTML[season] }}
    />
  )
}
