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

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v))
}
