/**
 * Pure 60fps character motion & secondary-physics math for the living mascot
 * (Feature 007): fixed-timestep squash/stretch springs, collar-pivot damped
 * pendulum when grabbed, acceleration-eased walk gait, dynamic ground shadow,
 * organic multi-sine breathing/cursor-glance idle, and lightweight particle
 * steps. Zero DOM or React dependencies so every helper is unit-testable.
 */

export interface SquashSpring {
  sx: number
  sy: number
  vx: number
  vy: number
}

export interface PendulumState {
  /** Angle in degrees around jacket collar pivot (`50% 14%`). */
  angle: number
  /** Angular velocity in deg/s. */
  omega: number
}

export interface WalkGaitSample {
  /** Vertical hip bob in px (<= 0 lifts body upward on passing phase). */
  bobY: number
  /** Subtle dynamic tilt in degrees synced to stride. */
  tiltDeg: number
  /** Volume-preserving horizontal scale. */
  sx: number
  /** Volume-preserving vertical scale. */
  sy: number
  /** Active walk frame index inside the cycle (`0..frameCount-1`). */
  frameIdx: number
  /** Next walk frame index for soft phase cross-dissolve. */
  nextIdx: number
  /** Cross-dissolve blend factor (`0..1`) from `frameIdx` to `nextIdx`. */
  blend: number
}

export interface ContactShadowSample {
  scaleX: number
  scaleY: number
  opacity: number
}

export interface AliveIdleSample {
  ty: number
  rotDeg: number
  sx: number
  sy: number
}

export interface MascotParticle {
  id: number
  kind: 'dust' | 'steam'
  x: number
  y: number
  vx: number
  vy: number
  size: number
  age: number
  life: number
}

export function createSquashSpring(): SquashSpring {
  return { sx: 1, sy: 1, vx: 0, vy: 0 }
}

/**
 * Impulsively compress/stretch the mascot while preserving approximate visual
 * volume (`targetSx * targetSy ≈ 1`), then let `stepSquashSpring` settle.
 */
export function impulseSquash(spring: SquashSpring, targetSx: number, targetSy: number): void {
  spring.sx = targetSx
  spring.sy = targetSy
  spring.vx = 0
  spring.vy = 0
}

/**
 * Slightly underdamped harmonic spring (`stiffness = 280, damping = 16.5`) that
 * recovers cleanly from anticipation crouch, takeoff stretch, and landing squash.
 */
export function stepSquashSpring(spring: SquashSpring, dt: number): void {
  const k = 280
  const c = 16.5
  const ax = (1 - spring.sx) * k - spring.vx * c
  const ay = (1 - spring.sy) * k - spring.vy * c
  spring.vx += ax * dt
  spring.vy += ay * dt
  spring.sx = clamp(spring.sx + spring.vx * dt, 0.72, 1.32)
  spring.sy = clamp(spring.sy + spring.vy * dt, 0.72, 1.32)
}

export function createPendulum(): PendulumState {
  return { angle: 0, omega: 0 }
}

/**
 * Damped collar-pivot pendulum (`transform-origin: 50% 14%`): dragging left/right
 * excites realistic inertial swing; stopping lets Adham pendulum-settle gently.
 */
export function stepCollarPendulum(
  state: PendulumState,
  horizAccelPxSec2: number,
  dt: number,
): void {
  const k = 92
  const c = 7.4
  // Horizontal acceleration rightwards drags the dangling body backward (negative deg).
  const drive = clamp(-horizAccelPxSec2 * 0.022, -480, 480)
  const alpha = -k * state.angle - c * state.omega + drive
  state.omega += alpha * dt
  state.angle = clamp(state.angle + state.omega * dt, -28, 28)
  if (Math.abs(state.angle) >= 27.9 && Math.sign(state.omega) === Math.sign(state.angle)) {
    state.omega *= -0.3
  }
}

/**
 * Smooth velocity ramping for autonomous walking: eases up smoothly on start
 * and brakes smoothly into the destination without robotic pops.
 */
export function stepWalkVelocity(
  currentVx: number,
  dxToTarget: number,
  maxSpeed: number,
  dt: number,
): number {
  const dist = Math.abs(dxToTarget)
  if (dist < 2) return 0
  const dir = Math.sign(dxToTarget)
  const accel = 760
  const decel = 720
  const brakeSpeed = Math.sqrt(2 * decel * dist)
  const desired = dir * Math.min(maxSpeed, brakeSpeed)
  const diff = desired - currentVx
  const maxStep = (Math.abs(desired) > Math.abs(currentVx) ? accel : decel) * dt
  if (Math.abs(diff) <= maxStep) return desired
  return currentVx + Math.sign(diff) * maxStep
}

/**
 * Computes distance-synced walk cycle bob, slight stride lean, volume-preserving
 * micro-squash, and soft keyframe cross-dissolve indices across `frameCount` poses.
 * With `frameCount = 4`: Contact A → Passing A → Contact B → Passing B.
 */
export function computeWalkGait(phaseRad: number, frameCount: number): WalkGaitSample {
  const twoPi = Math.PI * 2
  const norm = ((phaseRad % twoPi) + twoPi) % twoPi
  const cycleT = norm / twoPi // 0..1
  const count = Math.max(1, frameCount)
  const pos = cycleT * count
  const frameIdx = Math.floor(pos) % count
  const nextIdx = (frameIdx + 1) % count
  // Crisp hand-drawn sprite stepping (zero onion-skin double-exposure ghosting on dark ink outlines).
  const blend = 0

  // Two vertical hops per full stride cycle: 0 at wide contact, -6px at passing apex.
  const lift = Math.abs(Math.sin(norm))
  const bobY = -lift * 6.0
  const tiltDeg = Math.sin(norm * 2) * 1.6
  const sy = 1 + (lift - 0.45) * 0.042
  const sx = 1 / sy

  return { bobY, tiltDeg, sx, sy, frameIdx, nextIdx, blend }
}

/**
 * Grounded elliptical contact shadow directly underneath the character on the
 * nearest floor or card top edge — shrinks and softens cleanly with altitude.
 */
export function computeContactShadow(altitudePx: number): ContactShadowSample {
  const h = Math.max(0, altitudePx)
  const scaleX = clamp(1 - h / 460, 0.34, 1)
  const scaleY = clamp(1 - h / 520, 0.4, 1)
  const opacity = clamp(0.3 - h / 980, 0.05, 0.3)
  return { scaleX, scaleY, opacity }
}

/**
 * Organic multi-frequency idle breathing + subtle weight shift + gentle attentive
 * cursor tilt so Adham always feels alive rather than a frozen static PNG.
 */
export function computeAliveIdle(
  timeSec: number,
  cursorDx: number,
  cursorDy: number,
  isHovering: boolean,
  isSitting: boolean,
): AliveIdleSample {
  // Irrational frequency ratios avoid mechanical looping feel.
  const breath = Math.sin(timeSec * 1.75)
  const sway = Math.sin(timeSec * 0.72) + 0.35 * Math.sin(timeSec * 1.31)
  const dist = Math.hypot(cursorDx, cursorDy)
  const prox = dist < 260 ? 1 - dist / 260 : 0
  const glanceDeg = clamp(cursorDx / 110, -1, 1) * prox * (isSitting ? 1.8 : 2.8)
  const glanceLift = clamp(-cursorDy / 180, -0.5, 0.8) * prox * 1.5

  const hoverScale = isHovering ? 1.035 : 1
  const hoverLift = isHovering ? -2.5 : 0

  const sy = (1 + breath * 0.014) * hoverScale
  const sx = (1 - breath * 0.008) * hoverScale
  const ty = breath * -1.1 - glanceLift + hoverLift
  const rotDeg = sway * (isSitting ? 0.65 : 0.95) + glanceDeg

  return { ty, rotDeg, sx, sy }
}

export function stepMascotParticle(p: MascotParticle, dt: number): boolean {
  p.age += dt
  if (p.age >= p.life) return false
  p.x += p.vx * dt
  p.y += p.vy * dt
  if (p.kind === 'dust') {
    p.vx *= 0.92
    p.vy *= 0.9
    p.size += dt * 16
  } else {
    // Rising coffee steam curls gently upward.
    p.vx += Math.sin(p.age * 4.5 + p.id) * 18 * dt
    p.vy -= 12 * dt
    p.size += dt * 6
  }
  return true
}

export interface ActionTransformSample {
  tx: number
  ty: number
  sx: number
  sy: number
  rotDeg: number
}

export type PaintedActionKind =
  | 'anticipation'
  | 'airborneJump'
  | 'landHold'
  | 'perchSettle'
  | 'crouchToSit'
  | 'crouchToStand'
  | 'fallOnFloor'
  | 'getUpPush'
  | 'dustOff'
  | 'angry'
  | 'wave'

/** Bounded output guard: clamp to the acting envelope and normalize `-0` to `0`. */
function finalizePaintedSample(
  tx: number,
  ty: number,
  sx: number,
  sy: number,
  rotDeg: number,
): ActionTransformSample {
  const zero = (v: number, lo: number, hi: number): number => {
    const c = Math.max(lo, Math.min(hi, v))
    return c === 0 ? 0 : c
  }
  return {
    tx: zero(tx, -5, 5),
    ty: zero(ty, -16, 16),
    sx: zero(sx, 0.84, 1.18),
    sy: zero(sy, 0.84, 1.18),
    rotDeg: zero(rotDeg, -6, 6),
  }
}

/** Hermite smoothstep: C1-continuous ease-in/out for natural weight-transfer arcs. */
const smooth = (p: number): number => {
  const x = clamp(p, 0, 1)
  return x * x * (3 - 2 * x)
}

/**
 * 60fps physical follow-through curves for hand-painted `fullFrame` acting
 * sequences (007b batch 13). Keeps frames crisp (no strip slicing) while
 * adding real weight, anticipation, impact bounce, push-up drive and rhythmic
 * brushing oscillations so keyframes read as continuous motion instead of
 * frozen image swaps.
 */
export function computePaintedActionTransform(
  kind: PaintedActionKind,
  elapsedSec: number,
  durationSec: number,
  vy: number = 0,
  vx: number = 0,
): ActionTransformSample {
  const t = Number.isFinite(elapsedSec) ? Math.max(0, elapsedSec) : 0
  const dur = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 1
  const u = clamp(t / dur, 0, 1)
  const easeOut = (v: number): number => 1 - (1 - v) * (1 - v)

  switch (kind) {
    // Pre-launch coil: sinks, widens and leans into the takeoff (jump01).
    case 'anticipation': {
      const e = easeOut(u)
      return finalizePaintedSample(0, 4 * e, 1 + 0.05 * e, 1 - 0.05 * e, 2 * e)
    }
    // Volume-preserving flight stretch from vertical speed + athletic lean.
    case 'airborneJump': {
      const safeVy = Number.isFinite(vy) ? vy : 0
      const safeVx = Number.isFinite(vx) ? vx : 0
      const stretch = clamp(Math.abs(safeVy) / 900, 0, 1) * 0.85
      return finalizePaintedSample(
        0,
        0,
        1 - stretch * 0.06,
        1 + stretch * 0.07,
        clamp(safeVx * 0.01, -5, 5),
      )
    }
    // Damped elastic cushion right on floor touchdown (jump05).
    case 'landHold': {
      const decay = Math.exp(-t * 15)
      const wave = Math.cos(t * 26)
      return finalizePaintedSample(
        0,
        3 * decay * Math.max(0, wave),
        1 + 0.08 * decay * wave,
        1 - 0.075 * decay * wave,
        0,
      )
    }
    // Vertical drop onto the card edge (0..0.24s) then a soft cushion wave.
    case 'perchSettle': {
      if (t < 0.24) {
        const p = smooth(t / 0.24)
        return finalizePaintedSample(0, -14 * (1 - p), 0.98 + 0.02 * p, 1.03 - 0.03 * p, -1.5 * (1 - p))
      }
      const lt = t - 0.24
      const decay = Math.exp(-lt * 14)
      const wave = Math.sin(lt * 16)
      return finalizePaintedSample(
        0,
        2.2 * decay * wave,
        1 + 0.045 * decay * wave,
        1 - 0.042 * decay * wave,
        0,
      )
    }
    // Weighted smoothstep drop into the seated hold, then a soft settle tail.
    case 'crouchToSit': {
      if (u < 0.68) {
        const p = smooth(u / 0.68)
        const squash = Math.sin(p * Math.PI)
        return finalizePaintedSample(
          0,
          4.2 * p,
          1 + 0.035 * squash,
          1 - 0.035 * squash,
          1.6 * Math.sin(p * Math.PI * 1.25),
        )
      }
      const p = smooth((u - 0.68) / 0.32)
      const bounce = Math.sin(p * Math.PI) * (1 - 0.3 * p)
      const tailRot = 1.6 * Math.sin(Math.PI * 1.25)
      return finalizePaintedSample(
        0,
        4.2 * (1 - p),
        1 + 0.032 * bounce,
        1 - 0.032 * bounce,
        tailRot * (1 - p),
      )
    }
    // Smooth reverse rise: coil, effortful push, settling exhale to stand.
    case 'crouchToStand': {
      if (u < 0.28) {
        const p = smooth(u / 0.28)
        return finalizePaintedSample(0, 2.4 * p, 1 + 0.032 * p, 1 - 0.032 * p, 2.0 * p)
      }
      if (u < 0.72) {
        const p = smooth((u - 0.28) / 0.44)
        return finalizePaintedSample(
          0,
          2.4 - 5.6 * p,
          1.032 - 0.072 * p,
          0.968 + 0.072 * p,
          2.0 - 1.2 * p,
        )
      }
      const p = smooth((u - 0.72) / 0.28)
      return finalizePaintedSample(
        0,
        -3.2 * (1 - p),
        0.96 + 0.04 * p,
        1.04 - 0.04 * p,
        0.8 * (1 - p),
      )
    }
    // fall01 impact bounce + horizontal shudder, then fall02 heavy exhale.
    case 'fallOnFloor': {
      if (t < 0.25) {
        const decay = Math.exp(-t * 14)
        const wave = Math.cos(t * 22)
        const shudder = Math.exp(-t * 18) * Math.sin(t * 62)
        return finalizePaintedSample(
          3.5 * shudder,
          2 * decay * Math.max(0, wave),
          1 + 0.12 * decay * wave,
          1 - 0.1 * decay * wave,
          -3.8 * Math.exp(-t * 8),
        )
      }
      const bt = t - 0.25
      const breath = Math.sin(bt * 4.5)
      return finalizePaintedSample(0, -breath * 1.2, 1 - breath * 0.008, 1 + breath * 0.016, -1.2 + breath * 1.0)
    }
    // fall03 stern kneel coil, then fall04 effortful upward drive.
    case 'getUpPush': {
      if (t < 0.32) {
        const p = smooth(t / 0.32)
        const s = Math.sin(p * Math.PI)
        return finalizePaintedSample(0, 3.5 * s, 1 + 0.04 * s, 1 - 0.04 * s, 2.0 * p)
      }
      const p = smooth((t - 0.32) / 0.32)
      return finalizePaintedSample(
        0,
        -3.5 * Math.sin(p * Math.PI),
        1 - 0.04 * Math.sin(p * Math.PI),
        1 + 0.04 * Math.sin(p * Math.PI),
        2.0 * (1 - p),
      )
    }
    // fall05 exhale settle, fall06 sleeve brush x3, fall07 trouser brush x3.
    case 'dustOff': {
      if (t < 0.22) {
        const p = clamp(t / 0.22, 0, 1)
        return finalizePaintedSample(
          0,
          -2.5 * (1 - p) + 1.2 * Math.sin(p * Math.PI),
          1 - 0.012 * (1 - p),
          1 + 0.02 * (1 - p) - 0.015 * Math.sin(p * Math.PI),
          0,
        )
      }
      if (t < 0.79) {
        const bt = t - 0.22
        const sw = Math.sin(bt * Math.PI / 0.095)
        const env = Math.min(1, bt / 0.06)
        return finalizePaintedSample(
          sw * 2.6 * env,
          -Math.abs(sw) * 1.4 * env,
          1 + sw * 0.014 * env,
          1 - Math.abs(sw) * 0.012 * env,
          sw * 1.8 * env,
        )
      }
      const bt = t - 0.79
      const sw = Math.sin(bt * Math.PI / 0.095)
      const env = Math.min(1, bt / 0.06)
      return finalizePaintedSample(
        sw * 2.2 * env,
        Math.abs(sw) * 1.8 * env,
        1 + Math.abs(sw) * 0.014 * env,
        1 - Math.abs(sw) * 0.018 * env,
        (-1.4 + sw * 2.0) * env,
      )
    }
    // fall08 annoyed glare: slow breath and a subtle micro lean, fading out.
    case 'angry': {
      const fade = clamp(1 - Math.max(0, u - 0.8) / 0.2, 0, 1)
      const breath = Math.sin(t * 2.6)
      return finalizePaintedSample(
        0,
        -breath * 1.2 * fade,
        1 - breath * 0.008 * fade,
        1 + breath * 0.014 * fade,
        Math.sin(t * 1.7) * 0.9 * fade,
      )
    }
    // Friendly first-appearance greeting sway & micro-lift: ramps softly in
    // from idle and settles back to exact identity by the end of the wave.
    case 'wave': {
      const env = Math.min(1, t / 0.18) * Math.min(1, Math.max(0, dur - t) / 0.22)
      return finalizePaintedSample(
        0,
        -1.8 * env,
        1 - 0.008 * env,
        1 + 0.012 * env,
        Math.sin(t * Math.PI * 3.5) * 2.0 * env,
      )
    }
  }
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v))
}

export interface RestMicroLifeSample {
  tx: number
  ty: number
  rotDeg: number
  /** True during the brief warm exhale right after a coffee sip so the dock can puff extra steam. */
  sipExhale: boolean
}

export type RestMicroLifeActivity =
  | 'floorCoffee'
  | 'sitCoffee'
  | 'floorBook'
  | 'sitBook'
  | 'floorLaptop'
  | 'sitLaptop'

const restStill = (): RestMicroLifeSample => ({ tx: 0, ty: 0, rotDeg: 0, sipExhale: false })

function finalizeRestMicroLife(
  tx: number,
  ty: number,
  rotDeg: number,
  sipExhale: boolean,
): RestMicroLifeSample {
  const clean = (v: number): number => (Object.is(v, -0) ? 0 : v)
  return {
    tx: clean(clamp(tx, -2, 2)),
    ty: clean(clamp(ty, -2.5, 2.5)),
    rotDeg: clean(clamp(rotDeg, -2.5, 2.5)),
    sipExhale,
  }
}

/**
 * Subtle 60fps everyday micro-life layered onto calm resting poses (007b
 * batch 17): unhurried coffee sip nods, attentive book page-turn shifts, and
 * intermittent laptop typing bursts. Bounded and gentle so painted poses feel
 * genuinely inhabited without distorting ink lines.
 */
export function computeRestMicroLife(
  activity: string,
  elapsedInActSec: number,
): RestMicroLifeSample {
  const t = Number.isFinite(elapsedInActSec) ? Math.max(0, elapsedInActSec) : 0
  if (activity === 'floorCoffee' || activity === 'sitCoffee') {
    const phase = t % 2.6
    if (phase >= 0.55 && phase < 1.35) {
      // Unhurried sip nod: lifts toward the mug with a gentle head tilt.
      const s = Math.sin(((phase - 0.55) / 0.8) * Math.PI)
      return finalizeRestMicroLife(0.6 * s, -1.6 * s, -1.8 * s, false)
    }
    if (phase >= 1.35 && phase < 1.65) {
      // Satisfied exhale settle right after the sip (extra steam cue).
      const p = (phase - 1.35) / 0.3
      const settle = Math.sin(p * Math.PI)
      return finalizeRestMicroLife(0, 0.7 * settle, 0.4 * settle, true)
    }
    return restStill()
  }
  if (activity === 'floorBook' || activity === 'sitBook') {
    const phase = t % 2.4
    if (phase >= 1.85 && phase < 2.3) {
      // Smooth page-turn shift: leans into the next page.
      const s = Math.sin(((phase - 1.85) / 0.45) * Math.PI)
      return finalizeRestMicroLife(1.1 * s, -0.9 * s, 1.4 * s, false)
    }
    // Attentive reading breath/scan between page turns.
    return finalizeRestMicroLife(0, Math.sin(t * 1.4) * 0.4, Math.sin(t * 0.9) * 0.6, false)
  }
  if (activity === 'floorLaptop' || activity === 'sitLaptop') {
    const phase = t % 3
    if (phase < 1.85) {
      // Focused typing burst: rhythmic micro-bounce with a slight lean in.
      const env = Math.min(1, phase / 0.15) * Math.min(1, (1.85 - phase) / 0.15)
      return finalizeRestMicroLife(
        Math.sin(t * 14) * 0.45 * env,
        Math.abs(Math.sin(t * 11)) * 0.65 * env,
        (0.6 + Math.sin(t * 7) * 0.35) * env,
        false,
      )
    }
    // Calm screen-read pause: sits back with a tiny readability tilt.
    const rot = -0.4 * Math.sin(((phase - 1.85) / 1.15) * Math.PI)
    return finalizeRestMicroLife(0, 0, rot, false)
  }
  return restStill()
}
