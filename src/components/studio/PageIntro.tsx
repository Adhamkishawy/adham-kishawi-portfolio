import type { CSSProperties, ReactNode } from 'react'
import { preload } from 'react-dom'

import { Vignette } from '@/components/studio/StationVista'
import { LAMP_FOCAL, PAINTING, stationLook, type StationId } from '@/lib/studio-day'

import PageTitle from './PageTitle'

/** The room's stations in painting order, left to right (time of day follows it). */
const ROOM: readonly StationId[] = ['monitor', 'shelf', 'board', 'frames', 'door']

interface PageIntroProps {
  /** The corner of the studio this page belongs to. */
  station: Exclude<StationId, 'desk'>
  /** A short decorative marker above the title (e.g. "404"); hidden from screen readers. */
  kicker?: string
  title: string
  lead?: ReactNode
  /** Disable high-priority preloads when rendered inside a hidden not-found boundary. */
  eager?: boolean
  children?: ReactNode
}

/**
 * How each corner is framed (globals.css → `.page-vista`): the painting column
 * that stands at the anchor and how much wider than the view the room is.
 */
const CORNER: Record<Exclude<StationId, 'desk'>, { fx: number; fy: number; zoom: number }> = {
  monitor: { fx: 0.27, fy: 0.56, zoom: 1.3 },
  shelf: { fx: 0.4, fy: 0.56, zoom: 1.3 },
  board: { fx: 0.5, fy: 0.58, zoom: 1.5 },
  frames: { fx: 0.69, fy: 0.5, zoom: 1.34 },
  door: { fx: 0.83, fy: 0.56, zoom: 1.3 },
}

/**
 * The opening of an inner page: a large title and one plain line on paper,
 * and beside them the same studio as the home page, wall to wall, looking at
 * the page's corner of the room (work → monitor, services → board, …) at that
 * corner's time of day. The painting is decorative (`aria-hidden`, empty alt,
 * never mirrored: in Arabic the camera moves, not the art) and hidden in print.
 *
 * Adham himself is NOT painted in: on inner pages the small companion is
 * him, and the two never share the screen (BIG_FIGURE_SELECTOR).
 */
export default function PageIntro({ station, kicker, title, lead, eager = true, children }: PageIntroProps) {
  // The sheet the words are on: on a phone it is the biggest thing in the first screen,
  // and a background in the stylesheet would only be found after the stylesheet.
  if (eager) {
    preload('/studio/near/letter.webp', { as: 'image', fetchPriority: 'high' })
  }
  const corner = CORNER[station]
  const index = ROOM.indexOf(station)
  const day = stationLook(index, ROOM.length, ROOM, false)
  const night = stationLook(index, ROOM.length, ROOM, true)
  const style = {
    '--fx': corner.fx,
    '--fy': corner.fy,
    '--z-page': corner.zoom,
    '--ar': PAINTING.width / PAINTING.height,
    '--lx': LAMP_FOCAL.fx,
    '--ly': LAMP_FOCAL.fy,
  } as CSSProperties

  return (
    <>
    <div className="page-intro">
      <div data-page-vista={station} aria-hidden="true" dir="ltr" className="page-vista" style={style}>
        <div className="page-vista-frame">
          {day.plate === night.plate ? (
            <Vignette look={day} nightLook={night} eager={eager} edges />
          ) : (
            <>
              <Vignette look={day} nightLook={day} className="station-look-day" eager={eager} edges />
              <Vignette look={night} nightLook={night} className="station-look-night" eager={eager} first={false} edges />
            </>
          )}
        </div>
      </div>
      <div className="page-intro-copy">
        {kicker ? (
          <p aria-hidden="true" className="page-intro-kicker">
            {kicker}
          </p>
        ) : null}
        <PageTitle title={title} />
        {lead ? <p className="page-intro-lead">{lead}</p> : null}
        {children}
      </div>
    </div>
    {/* Once the room has scrolled away: no half lines between the header and the window's edge. */}
    <span aria-hidden="true" className="page-veil" />
    </>
  )
}
