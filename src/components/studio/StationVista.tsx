import type { CSSProperties } from 'react'

import {
  LAMP_FOCAL,
  PAINTING,
  PLATES,
  PLATE_SIZES,
  STATIONS,
  plateSrcSet,
  stationLook,
  type StationId,
  type StationLook,
} from '@/lib/studio-day'

interface StationVistaProps {
  station: StationId
  /** Position of this station among the stations on the page (0-based). */
  index: number
  /** Stations on the page, in page order (the route after the hero). */
  route: readonly StationId[]
}

/**
 * The painted view that opens a Home station ("A Day in the Studio",
 * specs/005-studio-immersion/studio-day.md §2). Server-rendered, decorative
 * (`aria-hidden`, empty alt), never mirrored (`dir="ltr"`, physical
 * coordinates):
 *
 * - Mobile, reduced motion, JS off: a slim framed vignette band of the wide
 *   painting, cropped on the station's focal point at the station's own time
 *   of day (globals.css → "A Day in the Studio").
 * - Desktop cinematic layout: the same element is a tall window onto the
 *   sticky stage behind the page; the framed still inside it only shows when
 *   the stage cannot run (save-data, paused ambient motion).
 *
 * The crop is the engine's cover-and-focus math expressed in container-query
 * units, so it needs no JS. Daylight and Lamp-on looks are both rendered and
 * the visitor's appearance picks one in CSS (one image when they share a plate).
 */
export default function StationVista({ station, index, route }: StationVistaProps) {
  const s = STATIONS[station]
  const day = stationLook(index, route.length, route, false)
  const night = stationLook(index, route.length, route, true)
  const style = {
    '--fx': s.fx,
    '--fy': s.fy,
    '--z-stage': s.zoom,
    '--z-band': s.bandZoom,
    '--ar': PAINTING.width / PAINTING.height,
    '--lx': LAMP_FOCAL.fx,
    '--ly': LAMP_FOCAL.fy,
  } as CSSProperties

  return (
    <div
      data-station-vista={station}
      aria-hidden="true"
      dir="ltr"
      className="station-vista"
      style={style}
    >
      <div className="station-vista-frame">
        {day.plate === night.plate ? (
          <Vignette look={day} nightLook={night} />
        ) : (
          <>
            <Vignette look={day} nightLook={day} className="station-look-day" />
            <Vignette look={night} nightLook={night} className="station-look-night" />
          </>
        )}
      </div>
    </div>
  )
}

function Vignette({
  look,
  nightLook,
  className = '',
}: {
  look: StationLook
  nightLook: StationLook
  className?: string
}) {
  const style = {
    '--overlay-day': look.overlay,
    '--overlay-night': nightLook.overlay,
    '--lamp-day': look.lamp,
    '--lamp-night': nightLook.lamp,
  } as CSSProperties
  return (
    <div className={`station-vignette ${className}`.trim()} style={style}>
      {/* eslint-disable-next-line @next/next/no-img-element -- decorative art crop, sized by CSS container units */}
      <img
        src={PLATES[look.plate].src}
        srcSet={plateSrcSet(look.plate)}
        sizes={PLATE_SIZES}
        alt=""
        width={PAINTING.width}
        height={PAINTING.height}
        loading="lazy"
        decoding="async"
        fetchPriority="low"
        draggable={false}
      />
      <span className="station-vignette-night" />
      <span className="station-vignette-lamp" />
    </div>
  )
}
