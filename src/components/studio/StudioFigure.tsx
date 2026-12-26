import type { CSSProperties } from 'react'

import { STATION_POSES, type StationPose } from '@/lib/studio-day'

/**
 * Adham painted into a still picture of the room (StationVista, PageIntro),
 * placed in painting fractions and lit by day or by the lamp. The Home scene
 * has its own, standing in depth (StudioScene).
 */
export default function StudioFigure({
  pose = STATION_POSES.desk,
  lazy = false,
}: {
  /** The station pose to paint (feature 006). */
  pose?: StationPose
  /** Lazy-load the cut-out (pictures below the fold). */
  lazy?: boolean
}) {
  const mask = `url(${pose.src})`
  const lightStyle = { maskImage: mask, WebkitMaskImage: mask } as CSSProperties
  const { box } = pose
  return (
    <div
      data-figure=""
      data-pose={pose.station}
      className="studio-figure"
      style={
        {
          '--fig-x': box.x,
          '--fig-y': box.y,
          '--fig-w': box.w,
          '--fig-h': box.h,
        } as CSSProperties
      }
    >
      <span className="studio-figure-shadow" />
      {/* eslint-disable-next-line @next/next/no-img-element -- painted cut-out placed in painting fractions */}
      <img
        className="studio-figure-img"
        src={pose.src}
        alt=""
        width={pose.width}
        height={pose.height}
        decoding="async"
        loading={lazy ? 'lazy' : undefined}
        draggable={false}
      />
      <span className="studio-figure-light studio-figure-warm" style={lightStyle} />
      <span className="studio-figure-light studio-figure-shade" style={lightStyle} />
    </div>
  )
}
