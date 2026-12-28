import { assign, setup } from 'xstate'

import { REST_OF_ACT, getAct, type ActId, type ActStance } from '@/lib/companion-acts'
import type { PublicCompanionTour, TourBranchId } from '@/lib/companion-tour-defaults'
import type { MotionGate } from '@/lib/motion-gating'

export type MascotPoseId =
  | 'idle'
  | 'idleBlink'
  | 'wave'
  | 'waveB'
  | 'walkA'
  | 'walkB'
  | 'walkC'
  | 'crouchDown'
  | 'sitFloorLaptopA'
  | 'sitFloorLaptopB'
  | 'sitFloorCoffee'
  | 'sitFloorBookA'
  | 'sitFloorBookB'
  | 'sitLaptop'
  | 'sitCoffee'
  | 'sitBook'
  | 'glassesReach'
  | 'coolGuide'
  | 'grabbed'
  | 'jumpFall'
  | 'fallOnFloor'
  | 'getUpPush'
  | 'dustOff'
  | 'dustOffB'
  | 'angry'
  | 'yawnStretch'

export type CompanionDialogState = 'closed' | 'prompt' | 'branch'

export interface MascotPoseMeta {
  src: string
  width: number
  height: number
  sitting: boolean
  /** Fraction of box height where feet/floor base or seated thigh rests (`0..1`). */
  anchorRatio: number
}

export const MASCOT_BASE_DIR = '/studio/mascot'

export const MASCOT_POSES: Record<MascotPoseId, MascotPoseMeta> = {
  idle: { src: `${MASCOT_BASE_DIR}/idle.webp`, width: 240, height: 320, sitting: false, anchorRatio: 0.9625 },
  idleBlink: { src: `${MASCOT_BASE_DIR}/idleBlink.webp`, width: 240, height: 320, sitting: false, anchorRatio: 0.9625 },
  wave: { src: `${MASCOT_BASE_DIR}/wave.webp`, width: 240, height: 320, sitting: false, anchorRatio: 0.9625 },
  waveB: { src: `${MASCOT_BASE_DIR}/waveB.webp`, width: 240, height: 320, sitting: false, anchorRatio: 0.9625 },
  walkA: { src: `${MASCOT_BASE_DIR}/walkA.webp`, width: 240, height: 320, sitting: false, anchorRatio: 0.9625 },
  walkB: { src: `${MASCOT_BASE_DIR}/walkB.webp`, width: 240, height: 320, sitting: false, anchorRatio: 0.9625 },
  walkC: { src: `${MASCOT_BASE_DIR}/walkC.webp`, width: 240, height: 320, sitting: false, anchorRatio: 0.9625 },
  crouchDown: { src: `${MASCOT_BASE_DIR}/crouchDown.webp`, width: 240, height: 320, sitting: false, anchorRatio: 0.9625 },
  sitFloorLaptopA: { src: `${MASCOT_BASE_DIR}/sitFloorLaptopA.webp`, width: 240, height: 320, sitting: false, anchorRatio: 0.9625 },
  sitFloorLaptopB: { src: `${MASCOT_BASE_DIR}/sitFloorLaptopB.webp`, width: 240, height: 320, sitting: false, anchorRatio: 0.9625 },
  sitFloorCoffee: { src: `${MASCOT_BASE_DIR}/sitFloorCoffee.webp`, width: 240, height: 320, sitting: false, anchorRatio: 0.9625 },
  sitFloorBookA: { src: `${MASCOT_BASE_DIR}/sitFloorBookA.webp`, width: 240, height: 320, sitting: false, anchorRatio: 0.9625 },
  sitFloorBookB: { src: `${MASCOT_BASE_DIR}/sitFloorBookB.webp`, width: 240, height: 320, sitting: false, anchorRatio: 0.9625 },
  sitLaptop: { src: `${MASCOT_BASE_DIR}/sitLaptop.webp`, width: 240, height: 320, sitting: true, anchorRatio: 0.705 },
  sitCoffee: { src: `${MASCOT_BASE_DIR}/sitCoffee.webp`, width: 240, height: 320, sitting: true, anchorRatio: 0.705 },
  sitBook: { src: `${MASCOT_BASE_DIR}/sitBook.webp`, width: 240, height: 320, sitting: true, anchorRatio: 0.705 },
  glassesReach: { src: `${MASCOT_BASE_DIR}/glassesReach.webp`, width: 240, height: 320, sitting: false, anchorRatio: 0.9625 },
  coolGuide: { src: `${MASCOT_BASE_DIR}/coolGuide.webp`, width: 240, height: 320, sitting: false, anchorRatio: 0.9625 },
  grabbed: { src: `${MASCOT_BASE_DIR}/grabbed.webp`, width: 240, height: 320, sitting: false, anchorRatio: 0.9625 },
  // Painted feet end at y=282 (tucked mid-air), not the shared 308 baseline.
  jumpFall: { src: `${MASCOT_BASE_DIR}/jumpFall.webp`, width: 240, height: 320, sitting: false, anchorRatio: 0.88125 },
  fallOnFloor: { src: `${MASCOT_BASE_DIR}/fallOnFloor.webp`, width: 240, height: 320, sitting: false, anchorRatio: 0.9625 },
  getUpPush: { src: `${MASCOT_BASE_DIR}/getUpPush.webp`, width: 240, height: 320, sitting: false, anchorRatio: 0.9625 },
  dustOff: { src: `${MASCOT_BASE_DIR}/dustOff.webp`, width: 240, height: 320, sitting: false, anchorRatio: 0.9625 },
  dustOffB: { src: `${MASCOT_BASE_DIR}/dustOffB.webp`, width: 240, height: 320, sitting: false, anchorRatio: 0.9625 },
  angry: { src: `${MASCOT_BASE_DIR}/angry.webp`, width: 240, height: 320, sitting: false, anchorRatio: 0.9625 },
  yawnStretch: { src: `${MASCOT_BASE_DIR}/yawnStretch.webp`, width: 240, height: 320, sitting: false, anchorRatio: 0.9625 },
}

/** 4-beat continuous walk cycle (`Contact → Passing → Heel-lift → Passing`). */
export const MASCOT_WALK_CYCLE: readonly MascotPoseId[] = ['walkA', 'walkB', 'walkC', 'walkB']

export type MascotFacing = 'right' | 'left'
export type FloorActivity = 'floorLaptop' | 'floorCoffee' | 'floorBook'

export type MascotActivity =
  | 'idle'
  | 'wave'
  | 'walk'
  | 'jump'
  | 'grabbed'
  | 'thrown'
  | 'fallOnFloor'
  | 'getUpPush'
  | 'dustOff'
  | 'angry'
  | 'crouchToSit'
  | 'crouchToStand'
  | 'floorLaptop'
  | 'floorCoffee'
  | 'floorBook'
  | 'glassesOnTransition'
  | 'glassesOffTransition'
  | 'coolGuide'
  | 'yawnStretch'
  | 'sitLaptop'
  | 'sitCoffee'
  | 'sitBook'
  /** One of the painted acts (companion-acts.ts); which one is `context.act`. */
  | 'act'

/** A move he can only make standing. */
export interface StandingRequest {
  activity: 'glassesOnTransition' | 'yawnStretch' | 'act'
  act?: ActId
  line: string | null
}

export interface CompanionDockContext {
  activity: MascotActivity
  /** The act he plays while `activity` is 'act' (or is about to sit down with). */
  act: ActId | null
  pendingFloorActivity: FloorActivity | 'act' | null
  /** Asked for while he sat on the floor: played once he is back on his feet. */
  afterStand: StandingRequest | null
  facing: MascotFacing
  dialog: CompanionDialogState
  selectedBranch: TourBranchId | null
  bubble: string | null
  hasWaved: boolean
  motionGate: MotionGate
  hiddenByVisitor: boolean
  throwCount: number
}

export type CompanionDockEvent =
  | { type: 'SET_MOTION_GATE'; gate: MotionGate }
  | { type: 'WAVE_DONE' }
  | { type: 'START_WALK'; facing: MascotFacing }
  | { type: 'START_JUMP'; facing: MascotFacing }
  | { type: 'PERCH_SIT'; activity: 'sitLaptop' | 'sitCoffee' | 'sitBook' | 'coolGuide' | 'act'; act?: ActId; facing?: MascotFacing }
  | { type: 'CROUCH_DOWN'; next: FloorActivity | 'act'; act?: ActId }
  | { type: 'PLAY_ACT'; act: ActId; line: string | null; facing?: MascotFacing }
  | { type: 'FINISH_CROUCH' }
  | { type: 'STAND_UP' }
  | { type: 'PUT_ON_SHADES'; line: string | null }
  | { type: 'SHADES_SETTLED' }
  | { type: 'TAKE_OFF_SHADES' }
  | { type: 'STRETCH'; line: string | null }
  | { type: 'GRAB' }
  | { type: 'THROW'; facing: MascotFacing; angryLine: string }
  | { type: 'LAND'; wasThrown: boolean; angryLine: string }
  | { type: 'GET_UP' }
  | { type: 'DUST_OFF'; line: string }
  | { type: 'SHOW_ANGRY'; line: string }
  | { type: 'CALM_DOWN' }
  | { type: 'SET_BUBBLE'; line: string | null }
  | { type: 'OPEN' }
  | { type: 'SELECT_BRANCH'; branch: TourBranchId }
  | { type: 'BACK' }
  | { type: 'CLOSE' }
  | { type: 'HIDE' }
  | { type: 'SHOW' }

/** How he holds himself when he is at rest or in an act; null in the middle of a move. */
export function restStance({ activity, act }: Pick<CompanionDockContext, 'activity' | 'act'>): ActStance | null {
  switch (activity) {
    case 'idle':
      return 'stand'
    case 'floorLaptop':
    case 'floorCoffee':
    case 'floorBook':
      return 'floor'
    case 'sitLaptop':
    case 'sitCoffee':
    case 'sitBook':
      return 'edge'
    case 'act':
      return act ? getAct(act).stance : 'stand'
    default:
      return null
  }
}

/** The event that sits him down (or changes what is in his hands) with an edge or a floor act. */
export function sitWith(id: ActId, facing?: MascotFacing): CompanionDockEvent {
  const rest = REST_OF_ACT[id]
  if (getAct(id).stance === 'floor') {
    return rest
      ? { type: 'CROUCH_DOWN', next: rest as FloorActivity }
      : { type: 'CROUCH_DOWN', next: 'act', act: id }
  }
  return rest
    ? { type: 'PERCH_SIT', activity: rest as 'sitLaptop' | 'sitCoffee' | 'sitBook', facing }
    : { type: 'PERCH_SIT', activity: 'act', act: id, facing }
}

/** From the floor he gets up first; from his feet the move starts at once. */
function standingMove(context: CompanionDockContext, request: StandingRequest) {
  return restStance(context) === 'floor'
    ? {
        activity: 'crouchToStand' as const,
        pendingFloorActivity: null,
        afterStand: request,
        bubble: null,
      }
    : {
        activity: request.activity,
        act: request.act ?? null,
        pendingFloorActivity: null,
        afterStand: null,
        bubble: request.line,
      }
}

/**
 * XState v5 brain governing Feature 007 v2's living painted companion:
 * - Waves politely once on initial reveal (`wave <-> waveB`).
 * - Floor living story arcs: `idle -> crouchToSit -> floorLaptop/Coffee/Book -> crouchToStand -> idle`.
 * - Daylight sunglasses arc: `idle -> glassesOnTransition -> coolGuide -> glassesOffTransition -> idle`.
 * - Night stretch arc: `idle -> yawnStretch -> idle`.
 * - Painted acts (companion-acts.ts): `idle -> act -> idle` on his feet, or sitting with one.
 * - Throw physics crash arc: `grabbed -> thrown -> fallOnFloor -> getUpPush -> dustOff -> angry -> idle`.
 * - Freezes cleanly at calm `'idle'` when `motionGate === 'static'` or hidden.
 */
export const companionDockMachine = setup({
  types: {
    context: {} as CompanionDockContext,
    events: {} as CompanionDockEvent,
  },
}).createMachine({
  id: 'companionDock',
  initial: 'active',
  context: {
    activity: 'idle',
    act: null,
    pendingFloorActivity: null,
    afterStand: null,
    facing: 'right',
    dialog: 'closed',
    selectedBranch: null,
    bubble: null,
    hasWaved: false,
    motionGate: 'static',
    hiddenByVisitor: false,
    throwCount: 0,
  },
  states: {
    active: {
      on: {
        SET_MOTION_GATE: {
          actions: assign(({ context, event }) => {
            const shouldWave =
              event.gate === 'full' &&
              !context.hiddenByVisitor &&
              !context.hasWaved &&
              context.dialog === 'closed'
            return {
              motionGate: event.gate,
              hasWaved: shouldWave ? true : context.hasWaved,
              activity:
                event.gate === 'static'
                  ? ('idle' as const)
                  : shouldWave
                    ? ('wave' as const)
                    : context.activity,
              pendingFloorActivity: event.gate === 'static' ? null : context.pendingFloorActivity,
              bubble: event.gate === 'static' ? null : context.bubble,
            }
          }),
        },
        WAVE_DONE: {
          actions: assign(({ context }) =>
            context.activity === 'wave' ? { activity: 'idle' as const } : {},
          ),
        },
        // Both also run beside the open panel: he answers, and he walks to what he shows
        // (specs/014-companion-guide). On his own he stays put while it is open.
        START_WALK: {
          actions: assign(({ context, event }) =>
            context.motionGate === 'full' && !context.hiddenByVisitor
              ? { activity: 'walk' as const, pendingFloorActivity: null, facing: event.facing, bubble: null }
              : {},
          ),
        },
        START_JUMP: {
          actions: assign(({ context, event }) =>
            context.motionGate === 'full' && !context.hiddenByVisitor && context.dialog === 'closed'
              ? { activity: 'jump' as const, pendingFloorActivity: null, facing: event.facing, bubble: null }
              : {},
          ),
        },
        PERCH_SIT: {
          actions: assign(({ context, event }) =>
            context.motionGate === 'full' && !context.hiddenByVisitor && context.dialog === 'closed'
              ? {
                  // He lands first and then puts the shades on, never mid-air.
                  activity:
                    event.activity === 'coolGuide' ? ('glassesOnTransition' as const) : event.activity,
                  act: event.act ?? null,
                  pendingFloorActivity: null,
                  facing: event.facing ?? context.facing,
                  bubble: null,
                }
              : {},
          ),
        },
        CROUCH_DOWN: {
          actions: assign(({ context, event }) =>
            context.motionGate === 'full' && !context.hiddenByVisitor && context.dialog === 'closed'
              ? restStance(context) === 'floor'
                ? // Already sitting there: he only changes what is in his hands.
                  { activity: event.next, act: event.act ?? null, pendingFloorActivity: null, bubble: null }
                : {
                    activity: 'crouchToSit' as const,
                    act: event.act ?? null,
                    pendingFloorActivity: event.next,
                    bubble: null,
                  }
              : {},
          ),
        },
        FINISH_CROUCH: {
          actions: assign(({ context }) => {
            if (context.activity === 'crouchToSit' && context.pendingFloorActivity) {
              return { activity: context.pendingFloorActivity, pendingFloorActivity: null }
            }
            return { activity: 'idle' as const, pendingFloorActivity: null }
          }),
        },
        STAND_UP: {
          actions: assign(({ context }) =>
            context.motionGate === 'full' && !context.hiddenByVisitor
              ? {
                  activity: 'crouchToStand' as const,
                  pendingFloorActivity: null,
                  afterStand: null,
                  bubble: null,
                }
              : { activity: 'idle' as const, pendingFloorActivity: null, bubble: null },
          ),
        },
        PUT_ON_SHADES: {
          actions: assign(({ context, event }) =>
            context.motionGate === 'full' && !context.hiddenByVisitor && context.dialog === 'closed'
              ? standingMove(context, { activity: 'glassesOnTransition', line: event.line })
              : {},
          ),
        },
        SHADES_SETTLED: {
          actions: assign(({ context }) =>
            context.activity === 'glassesOnTransition' ? { activity: 'coolGuide' as const } : {},
          ),
        },
        TAKE_OFF_SHADES: {
          actions: assign(({ context }) =>
            context.motionGate === 'full' && !context.hiddenByVisitor
              ? { activity: 'glassesOffTransition' as const, bubble: null }
              : { activity: 'idle' as const, bubble: null },
          ),
        },
        STRETCH: {
          actions: assign(({ context, event }) =>
            context.motionGate === 'full' && !context.hiddenByVisitor && context.dialog === 'closed'
              ? standingMove(context, { activity: 'yawnStretch', line: event.line })
              : {},
          ),
        },
        PLAY_ACT: {
          actions: assign(({ context, event }) =>
            context.motionGate === 'full' && !context.hiddenByVisitor
              ? {
                  ...standingMove(context, { activity: 'act', act: event.act, line: event.line }),
                  facing: event.facing ?? context.facing,
                }
              : {},
          ),
        },
        GRAB: {
          actions: assign(({ context }) =>
            context.hiddenByVisitor
              ? {}
              : {
                  activity: 'grabbed' as const,
                  pendingFloorActivity: null,
                  dialog: 'closed' as const,
                  selectedBranch: null,
                  bubble: null,
                },
          ),
        },
        THROW: {
          actions: assign(({ context, event }) => ({
            activity: 'thrown' as const,
            pendingFloorActivity: null,
            facing: event.facing,
            throwCount: context.throwCount + 1,
            bubble: event.angryLine,
          })),
        },
        LAND: {
          actions: assign(({ event }) =>
            event.wasThrown
              ? { activity: 'fallOnFloor' as const, bubble: event.angryLine }
              : { activity: 'idle' as const, bubble: null },
          ),
        },
        GET_UP: {
          actions: assign({
            activity: 'getUpPush',
          }),
        },
        DUST_OFF: {
          actions: assign(({ event }) => ({
            activity: 'dustOff' as const,
            bubble: event.line,
          })),
        },
        SHOW_ANGRY: {
          actions: assign(({ event }) => ({
            activity: 'angry' as const,
            bubble: event.line,
          })),
        },
        CALM_DOWN: {
          actions: assign(({ context }) => {
            const next = context.activity === 'crouchToStand' ? context.afterStand : null
            return {
              activity: next?.activity ?? ('idle' as const),
              act: next?.act ?? null,
              pendingFloorActivity: null,
              afterStand: null,
              bubble: next?.line ?? null,
            }
          }),
        },
        SET_BUBBLE: {
          actions: assign(({ event }) => ({ bubble: event.line })),
        },
        OPEN: {
          actions: assign({
            dialog: 'prompt',
            selectedBranch: null,
            activity: 'idle',
            pendingFloorActivity: null,
            bubble: null,
            hiddenByVisitor: false,
          }),
        },
        SELECT_BRANCH: {
          actions: assign(({ event }) => ({
            dialog: 'branch' as const,
            selectedBranch: event.branch,
          })),
        },
        BACK: {
          actions: assign({
            dialog: 'prompt',
            selectedBranch: null,
          }),
        },
        CLOSE: {
          actions: assign({
            dialog: 'closed',
            selectedBranch: null,
          }),
        },
        HIDE: {
          actions: assign({
            hiddenByVisitor: true,
            dialog: 'closed',
            selectedBranch: null,
            activity: 'idle',
            pendingFloorActivity: null,
            bubble: null,
          }),
        },
        SHOW: {
          actions: assign(({ context }) => ({
            hiddenByVisitor: false,
            activity:
              context.motionGate === 'full' && !context.hasWaved ? ('wave' as const) : ('idle' as const),
            hasWaved: context.motionGate === 'full' ? true : context.hasWaved,
          })),
        },
      },
    },
  },
})

/* ----------------------------------------------------- sprite pose mapping */

/** The old sprite an act stands on: its anchor, and what shows without the painted frames. */
const POSE_OF_STANCE: Readonly<Record<ActStance, MascotPoseId>> = {
  stand: 'idle',
  edge: 'sitCoffee',
  floor: 'sitFloorCoffee',
}

export function poseForActivity(
  activity: MascotActivity,
  altFrame = false,
  act: ActId | null = null,
): MascotPoseId {
  switch (activity) {
    case 'act':
      return POSE_OF_STANCE[act ? getAct(act).stance : 'stand']
    case 'walk':
      return altFrame ? 'walkB' : 'walkA'
    case 'wave':
      return altFrame ? 'waveB' : 'wave'
    case 'jump':
    case 'thrown':
      return 'jumpFall'
    case 'crouchToSit':
    case 'crouchToStand':
      return 'crouchDown'
    case 'floorLaptop':
      return altFrame ? 'sitFloorLaptopB' : 'sitFloorLaptopA'
    case 'floorCoffee':
      return 'sitFloorCoffee'
    case 'floorBook':
      return altFrame ? 'sitFloorBookB' : 'sitFloorBookA'
    case 'glassesOnTransition':
    case 'glassesOffTransition':
      return 'glassesReach'
    case 'dustOff':
      return altFrame ? 'dustOffB' : 'dustOff'
    case 'idle':
      return altFrame ? 'idleBlink' : 'idle'
    default:
      return activity
  }
}

/* ----------------------------------------------------- pure physics helpers */

export interface MascotBody {
  /** Center X in viewport px */
  x: number
  /** Feet/floor baseline Y in viewport px */
  y: number
  vx: number
  vy: number
  grounded: boolean
  perchId: string | null
}

export interface ViewportBounds {
  width: number
  height: number
  spriteWidth: number
  spriteHeight: number
  floorY: number
}

export interface PerchSurface {
  id: string
  left: number
  right: number
  /** Viewport-space top edge (px) — kept in step with scroll each frame. */
  top: number
  /** Document-space top edge (px) captured at scan time; lets the loop
   * follow scroll without re-measuring layout. */
  docTop?: number
}

/**
 * Re-derives every perch's viewport `top` from its document-space top for the
 * current scroll offset. Mutates in place (no per-frame allocation) and
 * returns the same array. Perches scanned without `docTop` are left as-is.
 */
export function syncPerchesToScroll(perches: PerchSurface[], scrollY: number): PerchSurface[] {
  for (const p of perches) {
    if (typeof p.docTop === 'number') p.top = p.docTop - scrollY
  }
  return perches
}

export const MASCOT_GRAVITY = 1950
const WALL_BOUNCE = 0.42
const FLOOR_FRICTION = 0.82

export function stepMascotPhysics(
  body: MascotBody,
  dtSeconds: number,
  bounds: ViewportBounds,
  perches: readonly PerchSurface[],
  ignorePerches = false,
): MascotBody {
  const dt = Math.min(Math.max(dtSeconds, 0), 0.05)
  const halfW = bounds.spriteWidth * 0.42
  const minX = halfW + 8
  const maxX = Math.max(minX, bounds.width - halfW - 8)
  const minY = bounds.spriteHeight + 8
  const floorY = Math.min(bounds.floorY, bounds.height - 8)

  let { x, y, vx, vy, grounded, perchId } = body
  const prevY = y

  if (!grounded) {
    vy += MASCOT_GRAVITY * dt
  }

  x += vx * dt
  y += vy * dt

  if (x < minX) {
    x = minX
    vx = Math.abs(vx) * WALL_BOUNCE
  } else if (x > maxX) {
    x = maxX
    vx = -Math.abs(vx) * WALL_BOUNCE
  }

  if (y < minY) {
    y = minY
    vy = Math.abs(vy) * 0.3
  }

  if (!ignorePerches && vy >= 0) {
    for (const p of perches) {
      if (x >= p.left + 26 && x <= p.right - 26 && prevY <= p.top + 10 && y >= p.top) {
        y = p.top
        vy = 0
        vx *= FLOOR_FRICTION
        grounded = true
        perchId = p.id
        return { x, y, vx, vy, grounded, perchId }
      }
    }
  }

  if (y >= floorY) {
    y = floorY
    vy = 0
    vx *= FLOOR_FRICTION
    grounded = true
    perchId = null
  }

  return { x, y, vx, vy, grounded, perchId }
}

/** Any higher and his head would be behind the header. */
export const HIGHEST_PERCH = 178

export function selectBestPerch(
  candidates: readonly PerchSurface[],
  currentX: number,
  viewportW: number,
  viewportH: number,
  obstacles: readonly RectLike[] = [],
): PerchSurface | null {
  const valid = candidates.filter((p) => {
    const width = p.right - p.left
    return (
      width >= 170 &&
      p.left >= 16 &&
      p.right <= viewportW - 16 &&
      p.top >= HIGHEST_PERCH &&
      p.top <= viewportH - 110
    )
  })
  if (valid.length === 0) return null
  // Batch 18: with no obstacles this stays the exact legacy center-distance
  // choice (backwards compatible for every existing caller and test).
  if (obstacles.length === 0) {
    return valid.reduce((best, item) => {
      const bestCx = (best.left + best.right) / 2
      const itemCx = (item.left + item.right) / 2
      return Math.abs(itemCx - currentX) < Math.abs(bestCx - currentX) ? item : best
    })
  }
  // Headroom-aware: only perches offering at least one X whose head zone is
  // clear of every obstacle qualify; the one whose clear X sits closest to the
  // mascot wins. None clear -> null (caller falls back to a floor activity).
  let bestPerch: PerchSurface | null = null
  let bestDist = Infinity
  for (const perch of valid) {
    const clearX = chooseClearPerchX(perch, currentX, obstacles)
    if (clearX === null) continue
    const dist = Math.abs(clearX - currentX)
    if (dist < bestDist) {
      bestDist = dist
      bestPerch = perch
    }
  }
  return bestPerch
}

/* ----------------------------------------------------- visibility & layout helpers */

export interface DockVisibilityInput {
  hiddenByVisitor: boolean
  isPrint: boolean
}

export function shouldShowCompanionDock(input: DockVisibilityInput): boolean {
  return !input.isPrint && !input.hiddenByVisitor
}

/**
 * Selector for the big painted Adham of features 005/006 (hero and station
 * vignettes). Decisions §3: on his own the small companion steps away while any
 * of these is in view. A visitor who calls him with the corner button keeps him.
 */
export const BIG_FIGURE_SELECTOR = '[data-figure]'

/**
 * The fixed studio stage (feature 005/006 runtime). Its figures sit behind the
 * whole page and cross-dissolve by opacity, so they are not observed for
 * intersection: the runtime publishes `data-studio-figure="on|off"` instead.
 */
export const STUDIO_STAGE_SELECTOR = '.studio-stage-view'

/**
 * True while the big figure is visible: either the stage says so, or any
 * in-flow figure (hero, still vignettes) intersects the viewport. Takes the
 * latest intersection flag per observed element (an IntersectionObserver
 * callback only reports the elements whose state changed).
 */
export function isBigFigureInView(
  visibility: ReadonlyMap<unknown, boolean>,
  stageFigureShown = false,
): boolean {
  if (stageFigureShown) return true
  for (const visible of visibility.values()) {
    if (visible) return true
  }
  return false
}

export interface RectLike {
  left: number
  top: number
  right: number
  bottom: number
}

export function rectsOverlap(a: RectLike, b: RectLike, margin = 12): boolean {
  return !(
    a.right + margin <= b.left ||
    a.left - margin >= b.right ||
    a.bottom + margin <= b.top ||
    a.top - margin >= b.bottom
  )
}

/**
 * Batch 18 headroom-aware perching: pick the standing X on `perch` closest to
 * `preferredX` where the mascot's head-and-shoulders zone (a `halfWidth ×
 * `headClearance` rect hovering just above the ledge) stays clear of every
 * obstacle rect. Candidates are tried nearest-first, so a wide ledge lets him
 * slide aside instead of covering a heading, filter pill or link. Returns
 * `null` when no candidate on the ledge is clear.
 */
export function chooseClearPerchX(
  perch: PerchSurface,
  preferredX: number,
  obstacles: readonly RectLike[],
  options?: { headClearance?: number; halfWidth?: number; edgeMargin?: number; legDrop?: number },
): number | null {
  const edgeMargin = options?.edgeMargin ?? 54
  const halfWidth = options?.halfWidth ?? 44
  const headClearance = options?.headClearance ?? 116
  // Seated on the ledge his shins hang over the card's top padding: keep
  // that strip clear too, so his feet never sit on the card's own title.
  const legDrop = options?.legDrop ?? 26

  const minX = perch.left + edgeMargin
  const maxX = perch.right - edgeMargin
  if (minX > maxX) return null

  const clampedPreferred = Math.max(minX, Math.min(maxX, preferredX))
  const candidates = [
    clampedPreferred,
    (minX + maxX) / 2,
    minX + (maxX - minX) * 0.25,
    minX + (maxX - minX) * 0.75,
    minX,
    maxX,
  ]
  const unique: number[] = []
  for (const candidate of candidates) {
    if (!unique.some((seen) => Math.abs(seen - candidate) < 1)) unique.push(candidate)
  }
  unique.sort((a, b) => Math.abs(a - preferredX) - Math.abs(b - preferredX))
  if (obstacles.length === 0) return unique[0]

  for (const x of unique) {
    const headRect: RectLike = {
      left: x - halfWidth,
      right: x + halfWidth,
      top: perch.top - headClearance,
      bottom: perch.top - 4,
    }
    const legRect: RectLike = {
      left: x - halfWidth * 0.7,
      right: x + halfWidth * 0.7,
      top: perch.top + 2,
      bottom: perch.top + legDrop,
    }
    if (
      !obstacles.some((obs) => rectsOverlap(headRect, obs, 4)) &&
      (legDrop <= 2 || !obstacles.some((obs) => rectsOverlap(legRect, obs, 0)))
    ) {
      return x
    }
  }
  return null
}

/**
 * The nearest place to `wish` on the ground where he stands in front of
 * nobody's words: his whole figure clear of every obstacle. `null` when the
 * page is written from side to side.
 */
export function chooseClearFloorX(
  wish: number,
  groundY: number,
  obstacles: readonly RectLike[],
  width: number,
): number | null {
  const near = obstacles.filter(({ top, bottom }) => bottom > groundY - 150 && top < groundY - 4)
  const clear = (x: number) => !near.some(({ left, right }) => right > x - 36 && left < x + 36)
  const [min, max] = [84, width - 84]
  const start = Math.max(min, Math.min(max, wish))
  for (let away = 0; away <= max - min; away += 12) {
    for (const x of [start - away, start + away]) if (x >= min && x <= max && clear(x)) return x
  }
  return null
}

export function resolveRouteHint(
  pathname: string,
  hints: PublicCompanionTour['routeHints'],
): string | null {
  const clean = pathname.replace(/^\/(en|ar)(?=\/|$)/, '') || '/'
  if (clean.startsWith('/work')) return hints.work
  if (clean.startsWith('/about') || clean.startsWith('/resume')) return hints.about
  if (clean.startsWith('/services')) return hints.services
  if (clean.startsWith('/contact')) return hints.contact
  return null
}

/* ------------------------------------------- persisted visitor hide/restore store */

export const COMPANION_HIDDEN_KEY = 'companion-dock-hidden'
const COMPANION_HIDDEN_EVENT = 'companionhiddenchange'

export function readCompanionHidden(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(COMPANION_HIDDEN_KEY) === 'true'
  } catch {
    return false
  }
}

/**
 * True once the visitor has asked for him with the corner button. From then on
 * he stays out everywhere, also beside the big painted figure and over the
 * page's words, until they press again (Adham, 2026-12-26: the button decides).
 */
export function readCompanionCalled(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(COMPANION_HIDDEN_KEY) === 'false'
  } catch {
    return false
  }
}

export function writeCompanionHidden(hidden: boolean): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(COMPANION_HIDDEN_KEY, hidden ? 'true' : 'false')
      window.dispatchEvent(new CustomEvent(COMPANION_HIDDEN_EVENT, { detail: hidden }))
    }
  } catch {
    // Storage unavailable: keep preference in memory for current session.
  }
}

export function subscribeCompanionHidden(listener: (hidden: boolean) => void): () => void {
  if (typeof window === 'undefined') return () => {}
  const onLocal = () => listener(readCompanionHidden())
  const onStorage = (event: StorageEvent) => {
    if (event.key === COMPANION_HIDDEN_KEY) {
      listener(event.newValue === 'true')
    }
  }
  window.addEventListener(COMPANION_HIDDEN_EVENT, onLocal)
  window.addEventListener('storage', onStorage)
  return () => {
    window.removeEventListener(COMPANION_HIDDEN_EVENT, onLocal)
    window.removeEventListener('storage', onStorage)
  }
}
