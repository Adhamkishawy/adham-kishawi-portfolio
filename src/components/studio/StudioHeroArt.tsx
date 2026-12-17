import type { CSSProperties } from 'react'

import {
  HERO_FRAMING,
  LAMP_FOCAL,
  MONITOR_SCREEN,
  MUG_FOCAL,
  PAINTING,
  PLATES,
  PLATE_SIZES,
  STATION_POSES,
  plateSrcSet,
  type PlateId,
  type StationPose,
} from '@/lib/studio-day'

/**
 * The painted room behind the Home hero — "the studio wakes up"
 * (docs/rnd/05-studio-day-direction.md §2 station 1, §4b tone).
 *
 * Server-rendered and decorative: `aria-hidden`, empty alts, `dir="ltr"` —
 * the painting is NEVER mirrored; in Arabic only the camera stands
 * elsewhere (HERO_FRAMING, CSS in globals.css → "The studio wakes up").
 *
 * Layers, inside one camera box sized like the painting:
 * - the light plates of the same room: morning (Daylight), dusk (the intro's
 *   middle step) and night (Lamp-on). The visitor's appearance picks the
 *   final plate in CSS, so the first painted frame is complete before JS.
 *   The intro (CSS, from first paint) opens on the other end of the day and
 *   lets the light arrive: dawn in Daylight, the lamp coming on in Lamp-on;
 * - details that only the opening shot carries: the sun beam with its dust,
 *   code on the monitor, steam from the mug (ambient loops, gated);
 * - the desk lamp's warm light (same element and maths as the stage's);
 * - Adham, standing beside the desk (`StudioFigure`), lit by the room.
 *
 * The stage runtime (studio-day-runtime.ts) later takes this camera over for
 * the scroll hand-off into the first station.
 */

/** Plates in stacking order (bottom → top). The runtime slots `noon` in after morning. */
const HERO_PLATES: readonly PlateId[] = ['morning', 'dusk', 'night']

/** Code on the monitor: indent and length as fractions of the screen, colour by token kind. */
const CODE_LINES = [
  { indent: 0, length: 0.46, tone: 'kw' },
  { indent: 0.08, length: 0.62, tone: 'fn' },
  { indent: 0.16, length: 0.38, tone: 'str' },
  { indent: 0.16, length: 0.54, tone: 'tx' },
  { indent: 0.08, length: 0.22, tone: 'kw' },
  { indent: 0.08, length: 0.5, tone: 'fn', typed: 0 },
  { indent: 0.16, length: 0.66, tone: 'tx', typed: 1 },
  { indent: 0.16, length: 0.34, tone: 'str', typed: 2 },
  { indent: 0.08, length: 0.14, tone: 'kw', typed: 3 },
] as const

/** Dust motes drifting in the sun beam (beam %, slow, out of phase). */
const DUST_MOTES = [
  { x: 22, y: 18, dx: 9, dy: 7, s: 2.2, dur: 19, delay: -3 },
  { x: 34, y: 30, dx: 7, dy: -6, s: 1.6, dur: 23, delay: -11 },
  { x: 41, y: 46, dx: 11, dy: 8, s: 1.8, dur: 17, delay: -7 },
  { x: 52, y: 38, dx: -8, dy: 9, s: 2.4, dur: 26, delay: -15 },
  { x: 58, y: 58, dx: 9, dy: 5, s: 1.5, dur: 21, delay: -2 },
  { x: 64, y: 49, dx: 10, dy: -7, s: 2, dur: 24, delay: -18 },
  { x: 47, y: 66, dx: 8, dy: 6, s: 1.6, dur: 20, delay: -9 },
  { x: 30, y: 52, dx: 7, dy: 8, s: 1.4, dur: 28, delay: -21 },
  { x: 71, y: 72, dx: 9, dy: -5, s: 1.8, dur: 22, delay: -13 },
] as const

/** Three thin steam wisps above the mug, offset in phase. */
const STEAM_WISPS = [
  { d: 'M20 58 C 16 48, 24 40, 19 30 S 22 14, 18 4', delay: 0 },
  { d: 'M14 58 C 11 49, 17 42, 13 33 S 15 19, 11 10', delay: -2.1 },
  { d: 'M26 58 C 29 49, 23 41, 27 32 S 24 18, 28 8', delay: -4.2 },
] as const

interface StudioHeroArtProps {
  /** `off` (dashboard) keeps the art a still frame: no loops at all. */
  ambient: 'off' | 'on'
}

export default function StudioHeroArt({ ambient }: StudioHeroArtProps) {
  const { desktop, mobile, push } = HERO_FRAMING
  const vars = {
    '--ar': PAINTING.width / PAINTING.height,
    '--hero-h': desktop.height,
    '--hero-floor': desktop.floorRow,
    '--hero-fx': desktop.sceneFx,
    '--hero-anchor-ltr': desktop.anchorLtr,
    '--push-from': push.from,
    '--push-fy': push.fy,
    '--m-fx': mobile.fx,
    '--m-fy': mobile.fy,
    '--m-share': mobile.widthShare,
    '--lx': LAMP_FOCAL.fx,
    '--ly': LAMP_FOCAL.fy,
    '--scr-x': MONITOR_SCREEN.x,
    '--scr-y': MONITOR_SCREEN.y,
    '--scr-w': MONITOR_SCREEN.w,
    '--scr-h': MONITOR_SCREEN.h,
    '--mug-x': MUG_FOCAL.fx,
    '--mug-y': MUG_FOCAL.fy,
  } as CSSProperties

  return (
    <div
      data-hero-art=""
      data-perch="hero-stage"
      data-studio-slot="hero"
      data-ambient={ambient}
      data-loops="still"
      dir="ltr"
      aria-hidden="true"
      className="studio-hero-art"
      style={vars}
    >
      <div data-hero-frame="" className="hero-frame">
        <div data-hero-rig="" className="hero-rig">
          <div data-hero-camera="" className="hero-camera">
            <div data-depth="room" className="hero-depth">
              {HERO_PLATES.map((id) => (
                // eslint-disable-next-line @next/next/no-img-element -- art plate placed by the camera maths, not a content image
                <img
                  key={id}
                  data-plate={id}
                  className="hero-plate"
                  src={PLATES[id].src}
                  srcSet={plateSrcSet(id)}
                  sizes={PLATE_SIZES}
                  alt=""
                  width={PAINTING.width}
                  height={PAINTING.height}
                  decoding="async"
                  fetchPriority={id === 'dusk' ? 'auto' : 'high'}
                  draggable={false}
                />
              ))}

              <div data-hero-details="" className="hero-details">
                {/* Morning sun through the window, with dust drifting in it. */}
                <div className="hero-beam">
                  <span className="hero-beam-shaft" />
                  <span className="hero-dust">
                    {DUST_MOTES.map((mote, index) => (
                      <span
                        key={index}
                        className="hero-dust-mote"
                        style={
                          {
                            '--mx': `${mote.x}%`,
                            '--my': `${mote.y}%`,
                            '--ms': `${mote.s}px`,
                            '--mote-dx': `${mote.dx}px`,
                            '--mote-dy': `${mote.dy}px`,
                            '--loop-dur': `${mote.dur}s`,
                            '--loop-delay': `${mote.delay}s`,
                          } as CSSProperties
                        }
                      />
                    ))}
                  </span>
                </div>

                {/* Code on the monitor; the last block types in, holds, clears. */}
                <div className="hero-screen">
                  {CODE_LINES.map((line, index) => (
                    <span
                      key={index}
                      className="hero-code-line"
                      data-tone={line.tone}
                      data-typed={'typed' in line ? line.typed : undefined}
                      style={
                        {
                          '--indent': line.indent,
                          '--len': line.length,
                          '--row': index,
                          '--typed': 'typed' in line ? line.typed : 0,
                        } as CSSProperties
                      }
                    />
                  ))}
                  <span className="hero-code-caret" />
                </div>

                {/* Steam: three thin wisps rising from the mug and thinning out. */}
                <svg viewBox="0 0 40 60" className="hero-steam" focusable="false">
                  {STEAM_WISPS.map((wisp, index) => (
                    <path
                      key={index}
                      d={wisp.d}
                      className="hero-steam-wisp"
                      style={{ '--loop-delay': `${wisp.delay}s` } as CSSProperties}
                      fill="none"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                    />
                  ))}
                </svg>
              </div>

              {/* The desk lamp's warm light (same element as the stage's). */}
              <span data-hero-lamp="" className="studio-stage-lamp hero-lamp" />
            </div>

            <div data-depth="figure" className="hero-depth">
              <StudioFigure />
            </div>
          </div>
        </div>
        {/* Paper feathers for the painting's side edges, driven by the hand-off. */}
        <span data-hero-edge="left" className="studio-edge studio-edge-left" />
        <span data-hero-edge="right" className="studio-edge studio-edge-right" />
        <div data-hero-scrim="" className="hero-scrim" />
      </div>
    </div>
  )
}

/**
 * Adham in the room: the painted figure placed in painting fractions
 * (HERO_FIGURE), with a contact shadow and the room's light on him — at
 * night the lamp warms his lamp side and the far side falls into shadow
 * (`--night`, globals.css). Still: no waving, no bobbing (tone §4b).
 * The stage runtime builds the same markup for the stage camera.
 */
export function StudioFigure({
  pose = STATION_POSES.desk,
  lazy = false,
}: {
  /** The station pose to paint (feature 006); the hero's desk pose by default. */
  pose?: StationPose
  /** Lazy-load the cut-out (station vignettes); the hero's own figure loads with the page. */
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
