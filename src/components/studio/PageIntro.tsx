import type { CSSProperties, ReactNode } from 'react'

import { Vignette } from '@/components/studio/StationVista'
import { LAMP_FOCAL, PAINTING, STATIONS, stationLook, type StationId } from '@/lib/studio-day'

/** The room's stations in painting order, left to right (time of day follows it). */
const ROOM: readonly StationId[] = ['monitor', 'shelf', 'board', 'frames', 'door']

interface PageIntroProps {
  /** The corner of the studio this page belongs to. */
  station: Exclude<StationId, 'desk'>
  /** A short decorative marker above the title (e.g. "404"); hidden from screen readers. */
  kicker?: string
  title: string
  lead?: ReactNode
  children?: ReactNode
}

/**
 * The opening of an inner page: a large title and one plain line beside a
 * painted window onto the same studio as the home page, cropped on the
 * page's corner of the room (work → monitor, services → board, …) at that
 * corner's time of day. The window is decorative (`aria-hidden`, empty alt,
 * never mirrored) and hidden in print.
 *
 * Adham himself is NOT painted in: on inner pages the small companion is
 * him, and the two never share the screen (BIG_FIGURE_SELECTOR).
 */
export default function PageIntro({ station, kicker, title, lead, children }: PageIntroProps) {
  const s = STATIONS[station]
  const index = ROOM.indexOf(station)
  const day = stationLook(index, ROOM.length, ROOM, false)
  const night = stationLook(index, ROOM.length, ROOM, true)
  const style = {
    '--fx': s.fx,
    '--fy': s.fy,
    '--z-band': s.bandZoom,
    '--z-page': Math.max(1.15, s.zoom * 0.62),
    '--ar': PAINTING.width / PAINTING.height,
    '--lx': LAMP_FOCAL.fx,
    '--ly': LAMP_FOCAL.fy,
  } as CSSProperties

  return (
    <div className="page-intro">
      <div className="page-intro-copy">
        {kicker ? (
          <p aria-hidden="true" className="page-intro-kicker">
            {kicker}
          </p>
        ) : null}
        <h1 className="page-intro-title">{title}</h1>
        {lead ? <p className="page-intro-lead">{lead}</p> : null}
        {children}
      </div>
      <div data-page-vista={station} aria-hidden="true" dir="ltr" className="page-vista" style={style}>
        <div className="page-vista-frame">
          {day.plate === night.plate ? (
            <Vignette look={day} nightLook={night} eager />
          ) : (
            <>
              <Vignette look={day} nightLook={day} className="station-look-day" eager />
              <Vignette look={night} nightLook={night} className="station-look-night" eager />
            </>
          )}
        </div>
      </div>
    </div>
  )
}
