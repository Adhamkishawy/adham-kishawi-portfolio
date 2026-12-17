/**
 * Feature 006 (T003): the actor stepper. Pure: `stepActor(state, input, dt)`
 * returns the next state. Owns WHERE the figure is and WHICH macro phase it is
 * in (entering → standing → leaving → away); the pose solver turns the result
 * into limb angles. Coordinates are viewport pixels along the floor line, x is
 * the left edge of the figure's canvas (a deliberate physical model: the art is
 * never mirrored for RTL, only the side he starts on changes).
 */

export type ActorMode = 'away' | 'entering' | 'standing' | 'leaving'

export type ActorState = {
  mode: ActorMode
  x: number
  vx: number
  /** 1 faces +x (right), -1 faces -x. */
  facing: 1 | -1
  /** Radians, advances with distance walked (drives the leg swing). */
  walkPhase: number
  /** 0..1 smoothed walk intensity. */
  walk: number
  /** 0..1 wave amount (eased). */
  wave: number
  /** Seconds left of the wave in `entering` / before `leaving`. */
  waveLeft: number
  /** 0..1 yawn amount, plays 0 → 1 → 0 over YAWN_SECONDS. */
  yawn: number
  yawnLeft: number
  /** 0..1 sunglasses on face (eased toward target). */
  glassesOn: number
  mug: number
  /** Seconds the figure has been standing without moving (idle clock). */
  idle: number
  /** Seconds until the next blink and the blink progress. */
  blinkIn: number
  blink: number
}

export type StepInput = {
  /** Where he wants to stand (already clamped to the track). */
  targetX: number
  minX: number
  maxX: number
  /** Lamp-on = night. */
  night: boolean
  /** Physical side he enters from / leaves to: -1 left of the viewport, 1 right. */
  startSide: 1 | -1
  figureWidth: number
  viewportWidth: number
  /** A deterministic 0..1 sample for the blink timer (inject Math.random). */
  random: number
}

export const WALK_SPEED = 240 // px/s cap
export const WAVE_SECONDS = 1.4
export const YAWN_SECONDS = 2.2
const STRIDE = 78 // px of travel per walk-phase radian pair (one leg cycle = 2π)
const ARRIVE_EPSILON = 2

export function createActor(): ActorState {
  return {
    mode: 'away',
    x: 0,
    vx: 0,
    facing: 1,
    walkPhase: 0,
    walk: 0,
    wave: 0,
    waveLeft: 0,
    yawn: 0,
    yawnLeft: 0,
    glassesOn: 1,
    mug: 0,
    idle: 0,
    blinkIn: 2.5,
    blink: 0,
  }
}

function approach(current: number, target: number, rate: number, dt: number): number {
  const delta = target - current
  const step = rate * dt
  if (Math.abs(delta) <= step) return target
  return current + Math.sign(delta) * step
}

/** Off-screen resting x for the given side. */
export function offscreenX(side: 1 | -1, figureWidth: number, viewportWidth: number): number {
  return side === -1 ? -figureWidth - 8 : viewportWidth + 8
}

/** Begin the entrance: place him off-screen on his start side. */
export function startEntrance(
  state: ActorState,
  input: Pick<StepInput, 'startSide' | 'figureWidth' | 'viewportWidth'>,
): ActorState {
  return {
    ...state,
    mode: 'entering',
    x: offscreenX(input.startSide, input.figureWidth, input.viewportWidth),
    vx: 0,
    facing: input.startSide === -1 ? 1 : -1,
    wave: 0,
    waveLeft: 0,
    idle: 0,
  }
}

/** Skip the entrance / snap to the resting spot (any key or pointer press). */
export function skipToStanding(state: ActorState, x: number): ActorState {
  return { ...state, mode: 'standing', x, vx: 0, walk: 0, wave: 0, waveLeft: 0, idle: 0 }
}

/** Start the goodbye: a short wave, then walk off toward `side`. */
export function startLeaving(state: ActorState): ActorState {
  if (state.mode === 'away' || state.mode === 'leaving') return state
  return { ...state, mode: 'leaving', waveLeft: 0.9, vx: 0 }
}

/** Queue the once-per-visit yawn. */
export function startYawn(state: ActorState): ActorState {
  if (state.yawnLeft > 0) return state
  return { ...state, yawnLeft: YAWN_SECONDS }
}

export function stepActor(prev: ActorState, input: StepInput, dt: number): ActorState {
  if (prev.mode === 'away') return prev
  const s: ActorState = { ...prev }

  // Accessories ease with the lamp.
  s.glassesOn = approach(s.glassesOn, input.night ? 0 : 1, 3.5, dt)
  s.mug = approach(s.mug, input.night ? 1 : 0, 3.5, dt)

  // Yawn: triangular 0 → 1 → 0.
  if (s.yawnLeft > 0) {
    s.yawnLeft = Math.max(0, s.yawnLeft - dt)
    const progress = 1 - s.yawnLeft / YAWN_SECONDS
    s.yawn = Math.sin(progress * Math.PI)
  } else {
    s.yawn = 0
  }

  // Blink every few seconds: 0.14 s close/open.
  if (s.blink > 0) {
    s.blink = Math.max(0, s.blink - dt / 0.14)
  } else {
    s.blinkIn -= dt
    if (s.blinkIn <= 0) {
      s.blink = 1
      s.blinkIn = 2.2 + input.random * 3.6
    }
  }

  // Where to?
  let goal = input.targetX
  if (s.mode === 'leaving') {
    goal = offscreenX(input.startSide === -1 ? 1 : -1, input.figureWidth, input.viewportWidth)
    // Wave goodbye first, standing still.
    if (s.waveLeft > 0) {
      s.waveLeft = Math.max(0, s.waveLeft - dt)
      goal = s.x
    }
  }
  if (s.mode === 'entering' && s.waveLeft > 0) {
    s.waveLeft = Math.max(0, s.waveLeft - dt)
    goal = s.x
    if (s.waveLeft === 0) s.mode = 'standing'
  }

  const distance = goal - s.x
  const arriving = Math.abs(distance) <= ARRIVE_EPSILON
  // Ease out: slow down inside 90 px of the goal.
  const desired = arriving ? 0 : Math.sign(distance) * Math.min(WALK_SPEED, Math.abs(distance) * 4 + 30)
  s.vx = approach(s.vx, desired, 900, dt)
  s.x += s.vx * dt
  if (arriving) {
    s.x = goal
    s.vx = 0
  }

  if (s.mode === 'standing') {
    s.x = Math.min(input.maxX, Math.max(input.minX, s.x))
  }

  const speed = Math.abs(s.vx)
  s.walk = approach(s.walk, Math.min(1, speed / 90), 6, dt)
  s.walkPhase += (speed / STRIDE) * dt * Math.PI
  if (speed > 12) s.facing = s.vx > 0 ? 1 : -1
  s.idle = speed < 4 ? s.idle + dt : 0

  // Wave target: the entrance greeting and the goodbye.
  const waving = s.waveLeft > 0
  s.wave = approach(s.wave, waving ? 1 : 0, 6, dt)

  if (s.mode === 'entering' && s.waveLeft === 0 && arriving) {
    s.waveLeft = WAVE_SECONDS
    // He turns to the viewer's reading direction while waving.
    s.facing = input.startSide === -1 ? 1 : -1
  }

  if (s.mode === 'leaving' && s.waveLeft === 0 && s.x === offscreenX(input.startSide === -1 ? 1 : -1, input.figureWidth, input.viewportWidth)) {
    s.mode = 'away'
    s.vx = 0
    s.walk = 0
    s.wave = 0
  }

  return s
}
