import type { CSSProperties } from 'react'

import StudioFigure from '@/components/studio/StudioFigure'

import {
  LAMP_FOCAL,
  PAINTING,
  PLATES,
  PLATE_SIZES,
  STATIONS,
  STATION_POSES,
  plateSrcSet,
  stationLook,
  type StationId,
  type StationLook,
  type StationPose,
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
/** Vertical crop focus for vignettes that show a pose: about his face. */
const VIGNETTE_FACE_FY = 0.48

export default function StationVista({ station, index, route }: StationVistaProps) {
  const s = STATIONS[station]
  const day = stationLook(index, route.length, route, false)
  const night = stationLook(index, route.length, route, true)
  // Adham at this station (feature 006), painted into the same crop.
  const pose = STATION_POSES[station].available ? STATION_POSES[station] : undefined
  const style = {
    '--fx': s.fx,
    // With Adham in the vignette, the crop rises to his face (a slim band
    // would otherwise cut him at the neck).
    '--fy': pose ? Math.min(s.fy, VIGNETTE_FACE_FY) : s.fy,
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
          <Vignette look={day} nightLook={night} pose={pose} />
        ) : (
          <>
            <Vignette look={day} nightLook={day} pose={pose} className="station-look-day" />
            <Vignette look={night} nightLook={night} pose={pose} className="station-look-night" />
          </>
        )}
      </div>
    </div>
  )
}

export function Vignette({
  look,
  nightLook,
  pose,
  className = '',
  eager = false,
  first = eager,
  edges = false,
}: {
  look: StationLook
  nightLook: StationLook
  pose?: StationPose
  className?: string
  /** Above the fold (inner-page intros): load with the page, not on scroll. */
  eager?: boolean
  /** The picture the page opens on; false for its stand-in at the other time of day. */
  first?: boolean
  /** The view may look past the painting: let the wall run on at both ends. */
  edges?: boolean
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
        loading={eager ? undefined : 'lazy'}
        decoding="async"
        fetchPriority={first ? 'high' : eager ? 'auto' : 'low'}
        draggable={false}
      />
      {edges
        ? (['left', 'right'] as const).map((side) => (
            <span
              key={side}
              className={`studio-stage-wall studio-stage-wall-${side}`}
              style={{
                backgroundImage: `url(/studio/day/edge-${look.plate}${side === 'left' ? '-left' : ''}.webp)`,
                backgroundSize: '100% 100%',
              }}
            />
          ))
        : null}
      <span className="station-vignette-night" />
      {pose ? <StudioFigure pose={pose} lazy /> : null}
      <span className="station-vignette-lamp" />
    </div>
  )
}
