import type { CSSProperties, ReactNode } from 'react'

import { HERO_FIGURE } from '@/lib/studio-day'
import {
  BARE_WALL,
  SUN_PATCH,
  BRANCH,
  DESK_SCREEN,
  FIGURE_Z,
  FLOOR_Y,
  FURNITURE,
  HOUSE,
  ROOM_DEPTH,
  ROOM_OBJECTS,
  RUG,
  STREET_Z,
  WALL_PLATE,
  WELCOME_X,
  WINDOW,
  WINDOW_SIZE,
  figurePlate,
  figureShadow,
} from '@/lib/studio-scene'

const ART = '/studio/scene'
/** Phones take the half-size cut-outs; from 1024 px up the camera comes close enough for the large ones. */
const SIZES = '(max-width: 1023px) 200px, 1600px'

type PlateProps = {
  name?: string
  /** Left and top edge, size and depth, in world units (src/lib/studio-scene.ts). */
  x: number
  y: number
  w: number
  h: number
  z: number
  /** Lying on the floor: `h` runs towards the visitor. */
  flat?: boolean
  /** Layout resolution of very large plates (they are scaled back up). */
  res?: number
  className?: string
  art?: string
  /** Painted stand-in of an object whose content lives in the page (specs/012). */
  standIn?: string
  priority?: boolean
  lazy?: boolean
  children?: ReactNode
}

function Plate({ name, standIn, x, y, w, h, z, flat, res, className = '', art, priority, lazy, children }: PlateProps) {
  const style = { '--x': x, '--y': y, '--w': w, '--h': h, '--z': z, '--r': res } as CSSProperties
  return (
    <div
      data-plate={name}
      data-stand-in={standIn}
      data-flat={flat ? '' : undefined}
      className={`scene-plate ${className}`.trim()}
      style={style}
    >
      {art ? (
        // eslint-disable-next-line @next/next/no-img-element -- decorative cut-out, sized in world units
        <img
          src={`${ART}/${art}.webp`}
          srcSet={`${ART}/${art}-sm.webp 640w, ${ART}/${art}.webp 1600w`}
          sizes={SIZES}
          alt=""
          loading={lazy ? 'lazy' : undefined}
          decoding="async"
          draggable={false}
          fetchPriority={priority && !lazy ? 'high' : 'auto'}
        />
      ) : null}
      {children}
    </div>
  )
}

/** The soft shadow a thing throws on the wall behind it; the runtime moves it with the light. */
function WallShadow({ of, standIn, art, x, top, w, h, z }: { of: string; standIn?: string; art: string; x: number; top: number; w: number; h: number; z: number }) {
  return (
    <div
      data-shadow={of}
      data-stand-in={standIn}
      data-depth-z={z}
      className="scene-plate scene-shadow"
      style={
        { '--x': x - (w * 1.24) / 2, '--y': top - h * 0.12, '--w': w * 1.24, '--h': h * 1.12, '--z': 2 } as CSSProperties
      }
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- decorative shadow */}
      <img src={`${ART}/${art}-shadow.webp`} alt="" loading="lazy" decoding="async" draggable={false} />
    </div>
  )
}

/** How wide a wall or floor his shadow may wander over, in widths of its picture. */
const CAST_ROOM = 3.4

/**
 * Adham's own shadow, one set per pose: it runs from his soles over the floor
 * (`floor`), climbs the wall (`wall`), and lies the other way when the lamp is
 * lit (`lamp`). The runtime copies the set for his other poses and turns all
 * of them with the light (studio-day-runtime.ts).
 */
function FigureCast({ on, x }: { on: 'wall' | 'floor' | 'lamp'; x: number }) {
  const { w, h } = figureShadow('desk')
  const box =
    on === 'lamp'
      ? { '--x': x, '--y': FLOOR_Y - 1, '--w': 1, '--h': 1, '--z': FIGURE_Z }
      : on === 'floor'
        ? { '--x': x - (w * CAST_ROOM) / 2, '--y': FLOOR_Y - 1, '--w': w * CAST_ROOM, '--h': FIGURE_Z, '--z': 0 }
        : { '--x': x - (w * CAST_ROOM) / 2, '--y': FLOOR_Y - h, '--w': w * CAST_ROOM, '--h': h, '--z': 2 }
  return (
    <div
      data-cast={on}
      data-cast-pose="desk"
      data-shown="1"
      data-flat={on === 'wall' ? undefined : ''}
      className={`scene-plate scene-cast scene-cast-${on}`}
      style={{ ...box, '--sw': w, '--sh': h } as CSSProperties}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- decorative shadow */}
      <img src={`${ART}/figure-desk-shadow.webp`} alt="" loading="lazy" decoding="async" draggable={false} />
    </div>
  )
}

function FootShadow({ name, x, w, z }: { name: string; x: number; w: number; z: number }) {
  return (
    <Plate name={`foot-${name}`} flat x={x - (w * 1.1) / 2} y={FLOOR_Y - 2} w={w * 1.1} h={190} z={z - 95} className="scene-foot" />
  )
}

/**
 * The Home scene (specs/010-into-the-painting): the studio painting cut into
 * plates that stand at real depths, seen from the street through the window.
 *
 * Server-rendered and decorative (`aria-hidden`, `dir="ltr"`, never mirrored).
 * Every size is in world units times `--u` (globals.css → "Into the painting"),
 * and the opening camera is CSS too, so the first frame is complete without
 * JavaScript. studio-day-runtime.ts then moves the camera, the light and Adham.
 */
export default function StudioScene() {
  const welcome = figurePlate('desk')
  const windowLeft = WINDOW.x - WINDOW_SIZE.w / 2
  const windowTop = WINDOW.y - WINDOW_SIZE.h / 2
  const { bookcase, desk, chair } = FURNITURE

  return (
    <div data-studio-stage-host aria-hidden="true" className="studio-stage">
      <div data-scene dir="ltr" className="studio-stage-view">
        <div className="scene-stage" data-scene-stage="room">
          {/* What lies on the floor is under everything that stands: its own world, so planes never cross. */}
          <div className="scene-world" data-scene-world>
            <Plate name="floor" flat res={0.5} x={WALL_PLATE.x - WALL_PLATE.w / 2} y={FLOOR_Y} w={WALL_PLATE.w} h={ROOM_DEPTH} z={0} className="scene-floor" />
            <Plate name="rug" flat lazy x={RUG.x - RUG.w / 2} y={FLOOR_Y - 1} w={RUG.w} h={RUG.depth} z={RUG.z} art="rug" />
            {Object.entries(FURNITURE).map(([id, thing]) => (
              <FootShadow key={id} name={id} x={thing.x} w={thing.w} z={thing.z} />
            ))}
            <FigureCast on="floor" x={WELCOME_X} />
            <FigureCast on="lamp" x={WELCOME_X} />
          </div>
          <div className="scene-world" data-scene-world data-scene-room>
            <Plate name="wall" res={0.67} x={WALL_PLATE.x - WALL_PLATE.w / 2} y={FLOOR_Y - WALL_PLATE.h} w={WALL_PLATE.w} h={WALL_PLATE.h} z={0} art="wall" priority />
            <Plate name="bare-wall" lazy x={BARE_WALL.x} y={BARE_WALL.y} w={BARE_WALL.w} h={BARE_WALL.h} z={BARE_WALL.z} art="bare-wall" />
            <Plate name="sun-patch" lazy x={SUN_PATCH.x} y={SUN_PATCH.y} w={SUN_PATCH.w} h={SUN_PATCH.h} z={SUN_PATCH.z} art="sun-patch" />
            {Object.entries(FURNITURE).map(([id, thing]) => (
              <WallShadow key={id} of={id} standIn={id === 'bookcase' ? 'shelves' : undefined} art={id} x={thing.x} top={FLOOR_Y - thing.h} w={thing.w} h={thing.h} z={thing.z} />
            ))}
            <FigureCast on="wall" x={WELCOME_X} />
            {(['board', 'frames'] as const).map((id) => {
              const { x, y, z, w, h } = ROOM_OBJECTS[id]
              return (
                <Plate key={id} name={id} standIn={id} lazy x={x - w / 2} y={y - h / 2} w={w} h={h} z={z} art={id} className="scene-hung" />
              )
            })}
            <Plate name="bookcase" standIn="shelves" x={bookcase.x - bookcase.w / 2} y={FLOOR_Y - bookcase.h} w={bookcase.w} h={bookcase.h} z={bookcase.z} art="bookcase" />
            <Plate name="desk" x={desk.x - desk.w / 2} y={FLOOR_Y - desk.h} w={desk.w} h={desk.h} z={desk.z} art="desk">
              <span
                data-scene-screen
                className="scene-screen"
                style={
                  {
                    '--scr-x': DESK_SCREEN.x,
                    '--scr-y': DESK_SCREEN.y,
                    '--scr-w': DESK_SCREEN.w,
                    '--scr-h': DESK_SCREEN.h,
                  } as CSSProperties
                }
              />
            </Plate>
            <div
              data-figure=""
              data-pose="desk"
              data-shown="1"
              className="scene-plate scene-figure"
              style={
                {
                  '--x': WELCOME_X - welcome.w / 2,
                  '--y': welcome.top,
                  '--w': welcome.w,
                  '--h': welcome.h,
                  '--z': FIGURE_Z,
                } as CSSProperties
              }
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- decorative figure, sized in world units */}
              <img
                src={HERO_FIGURE.src}
                srcSet={`${HERO_FIGURE.small} 640w, ${HERO_FIGURE.src} 1600w`}
                sizes={SIZES}
                width={HERO_FIGURE.width}
                height={HERO_FIGURE.height}
                alt=""
                decoding="async"
                draggable={false}
              />
            </div>
            <Plate name="chair" x={chair.x - chair.w / 2} y={FLOOR_Y - chair.h} w={chair.w} h={chair.h} z={chair.z} art="chair" />
          </div>
        </div>

        {/* Light laid over the finished room; the runtime fades and places it. */}
        <div data-light="dawn" className="scene-light scene-dawn" />
        <div data-light="golden" className="scene-light scene-golden" />
        <div data-light="dusk" className="scene-light scene-dusk" />
        <div data-light="night" className="scene-light scene-night" />
        <div data-light="lamp" className="scene-lamp" />
        <div data-light="glow" className="scene-glow" />

        <div className="scene-stage" data-scene-stage="street">
          <div className="scene-world" data-scene-world>
            <Plate name="house" res={0.79} x={HOUSE.left} y={HOUSE.top} w={HOUSE.w} h={HOUSE.h} z={STREET_Z} art="house" priority className="scene-house" />
            <Plate name="sash-left" x={windowLeft} y={windowTop} w={WINDOW_SIZE.w / 2} h={WINDOW_SIZE.h} z={STREET_Z + 6} art="sash" className="scene-sash scene-sash-left" />
            <Plate name="sash-right" x={WINDOW.x} y={windowTop} w={WINDOW_SIZE.w / 2} h={WINDOW_SIZE.h} z={STREET_Z + 6} art="sash" className="scene-sash scene-sash-right" />
            <Plate name="branch" res={1.7} x={0} y={0} w={BRANCH.w} h={BRANCH.h} z={BRANCH.z} art="branch" className="scene-branch" />
          </div>
        </div>
        <canvas data-scene-snow className="scene-snow" />
      </div>
    </div>
  )
}
