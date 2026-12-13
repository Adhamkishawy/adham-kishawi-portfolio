/**
 * Pure 2D seasonal particle engine (Feature 003, T030 — data-model.md §3 & §5).
 *
 * Everything simulation-shaped is plain TypeScript driven by an explicit
 * seeded PRNG, so particle creation and stepping are deterministic and
 * unit-testable in Node. The only DOM touch is `createOffscreenMotifSprites`
 * and `drawParticles`, which pre-render each motif variant once onto a small
 * off-screen canvas and then blit those buffers — no per-frame path
 * allocation, shadows or filters.
 *
 * Performance shape (constitution VII): ≤ 32 particles at the highest cap,
 * one `drawImage` each, DPR capped at 2, and a single rAF step never advances
 * the clock by more than `MAX_STEP_MS`.
 */

import {
  SEASON_PRESETS,
  getSeasonPreset,
  normalizeAmbientEffectsLevel,
  normalizeSeasonId,
  type AmbientEffectsLevel,
  type ParticleMotif,
  type SeasonId,
} from './seasons'

export type ParticleAppearance = 'day' | 'night'

/** One rAF step never advances the simulation by more than this (ms). */
export const MAX_STEP_MS = 50
/** Below this viewport width (CSS px) the mobile density cap applies. */
export const MOBILE_BREAKPOINT_PX = 768
/** Device pixel ratio cap: a 3×/4× screen must not multiply the fill cost. */
export const MAX_DPR = 2
/** Transparent padding around each pre-rendered sprite (CSS px, each side). */
export const SPRITE_PADDING_CSS = 1

export function clampDpr(dpr: number): number {
  if (!Number.isFinite(dpr) || dpr <= 0) return 1
  return Math.min(dpr, MAX_DPR)
}

/**
 * The particle budget for a season/level/viewport, straight from the
 * `SEASON_PRESETS` density caps (data-model.md §3): mobile below 768 CSS px,
 * desktop from 768 up, and `'off'` always means zero particles.
 */
export function resolveDensityTarget(
  season: SeasonId,
  level: AmbientEffectsLevel,
  viewportWidth: number,
): number {
  const normalizedLevel = normalizeAmbientEffectsLevel(level)
  if (normalizedLevel === 'off') return 0
  const caps = SEASON_PRESETS[normalizeSeasonId(season)].densityCaps[normalizedLevel]
  return viewportWidth < MOBILE_BREAKPOINT_PX ? caps.mobile : caps.desktop
}

/* ------------------------------------------------------------------ *
 * Deterministic PRNG (mulberry32). The state travels inside           *
 * AmbientParticleState so later spawns (density sync after a resize)  *
 * continue the exact same stream.                                     *
 * ------------------------------------------------------------------ */

function nextRandom(rng: { rngState: number }): number {
  rng.rngState = (rng.rngState + 0x6d2b79f5) >>> 0
  let t = rng.rngState
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

type Range = readonly [min: number, max: number]

/** Per-motif motion: soft, slow drift in CSS px per second / radians. */
export interface MotifMotionProfile {
  /** Vertical speed range; negative = gently rising. */
  speedY: Range
  /** Base horizontal drift range. */
  speedX: Range
  /** Sine sway amplitude range (px) — the calm sideways wander. */
  sway: Range
  /** Sway angular speed range (rad/s). */
  swaySpeed: Range
  /** Spin range (rad/s); [0, 0] for round motifs that never rotate. */
  spin: Range
  /** Per-particle multiplier of the pre-rendered sprite size. */
  scale: Range
}

export const MOTION_PROFILES: Record<ParticleMotif, MotifMotionProfile> = {
  // Floating studio dust: lazy Brownian-ish drift, tiny soft dots.
  dust: {
    speedY: [-3, 3],
    speedX: [-2, 2],
    sway: [2, 6],
    swaySpeed: [0.2, 0.6],
    spin: [0, 0],
    scale: [0.7, 1.2],
  },
  // Snow: calm steady fall with a gentle sway.
  snow: {
    speedY: [14, 34],
    speedX: [-4, 4],
    sway: [5, 14],
    swaySpeed: [0.4, 1.1],
    spin: [0, 0],
    scale: [0.8, 1.3],
  },
  // Petals: slower fall, wider wander, tumbling rotation.
  petals: {
    speedY: [12, 26],
    speedX: [-6, 6],
    sway: [8, 20],
    swaySpeed: [0.5, 1.2],
    spin: [-1.2, 1.2],
    scale: [0.85, 1.25],
  },
  // Sun motes: warm specks slowly rising through the light.
  'sun-motes': {
    speedY: [-4, -1],
    speedX: [-1.5, 1.5],
    sway: [1.5, 4],
    swaySpeed: [0.3, 0.8],
    spin: [0, 0],
    scale: [0.75, 1.3],
  },
  // Leaves: the liveliest motif — wind drift, spin, wider size spread.
  leaves: {
    speedY: [16, 32],
    speedX: [3, 14],
    sway: [6, 16],
    swaySpeed: [0.5, 1.3],
    spin: [-2, 2],
    scale: [0.85, 1.25],
  },
}

/**
 * Translucent motif inks for both appearances, all drawn from the locked
 * Feature 003 seasonal palette (contracts/season-tokens.md §1 and the hero
 * window scenes): soft enough to never fight the reading zone, tinted per
 * season so Daylight stays airy and Lamp-on keeps its warm glow.
 */
export interface MotifInks {
  /** Primary translucent fill (hex). */
  fill: string
  fillAlpha: number
  /** Secondary detail ink (highlight or cel vein, hex). */
  detail: string
  detailAlpha: number
}

export const MOTIF_INKS: Record<ParticleMotif, Record<ParticleAppearance, MotifInks>> = {
  dust: {
    day: { fill: '#0E5E5B', fillAlpha: 0.14, detail: '#F8FAF8', detailAlpha: 0.28 },
    night: { fill: '#6EC4BE', fillAlpha: 0.22, detail: '#D6EAE8', detailAlpha: 0.3 },
  },
  snow: {
    day: { fill: '#2B5B84', fillAlpha: 0.2, detail: '#DAE6F2', detailAlpha: 0.45 },
    night: { fill: '#DAE6F2', fillAlpha: 0.55, detail: '#FFFFFF', detailAlpha: 0.5 },
  },
  petals: {
    day: { fill: '#E89264', fillAlpha: 0.3, detail: '#F8FAF8', detailAlpha: 0.5 },
    night: { fill: '#F4DED3', fillAlpha: 0.34, detail: '#E89264', detailAlpha: 0.3 },
  },
  'sun-motes': {
    day: { fill: '#F0BE4E', fillAlpha: 0.32, detail: '#F3E5C8', detailAlpha: 0.55 },
    night: { fill: '#F0BE4E', fillAlpha: 0.38, detail: '#F3E5C8', detailAlpha: 0.5 },
  },
  leaves: {
    day: { fill: '#963F18', fillAlpha: 0.3, detail: '#B26B12', detailAlpha: 0.4 },
    night: { fill: '#E89264', fillAlpha: 0.34, detail: '#F0BE4E', detailAlpha: 0.35 },
  },
}

/** Base sprite diameters (CSS px) — one pre-rendered variant buffer each. */
export const MOTIF_SPRITE_SIZES: Record<ParticleMotif, readonly number[]> = {
  dust: [2.5, 3.5, 4.5],
  snow: [3, 4.5, 6],
  petals: [6, 7.5, 9],
  'sun-motes': [3.5, 5, 6.5],
  leaves: [6.5, 8, 10],
}

/* ------------------------------------------------------------------ *
 * State                                                              *
 * ------------------------------------------------------------------ */

export interface AmbientParticle {
  x: number
  y: number
  vx: number
  vy: number
  /** Multiplier of the pre-rendered sprite variant size. */
  scale: number
  angle: number
  spin: number
  swayAmplitude: number
  swaySpeed: number
  swayPhase: number
  spriteIndex: number
  /** Wrap margin: the particle's visual radius in CSS px. */
  radius: number
}

export interface AmbientParticleState {
  season: SeasonId
  motif: ParticleMotif
  level: AmbientEffectsLevel
  appearance: ParticleAppearance
  /** Viewport size in CSS px (the canvas draws in CSS px over a DPR transform). */
  width: number
  height: number
  /** Current particle budget for the season/level/width. */
  target: number
  particles: AmbientParticle[]
  /** mulberry32 state — keeps later spawns on the same deterministic stream. */
  rngState: number
  /** Total simulated ms (clamped steps only); drives the sway phase. */
  elapsedMs: number
}

export interface CreateParticleStateOptions {
  season: SeasonId
  level: AmbientEffectsLevel
  width: number
  height: number
  appearance?: ParticleAppearance
  /** Deterministic seed for the PRNG (default 1). */
  seed?: number
}

function spawnParticle(state: AmbientParticleState, rng: { rngState: number }): AmbientParticle {
  const profile = MOTION_PROFILES[state.motif]
  const sizes = MOTIF_SPRITE_SIZES[state.motif]
  const pick = (range: Range): number => {
    const value = range[0] + nextRandom(rng) * (range[1] - range[0])
    return value
  }
  const spriteIndex = Math.floor(nextRandom(rng) * sizes.length) % sizes.length
  const scale = pick(profile.scale)
  const spins = profile.spin
  return {
    x: nextRandom(rng) * state.width,
    y: nextRandom(rng) * state.height,
    vx: pick(profile.speedX),
    vy: pick(profile.speedY),
    scale,
    angle: spins[0] === 0 && spins[1] === 0 ? 0 : nextRandom(rng) * Math.PI * 2,
    spin: pick(spins),
    swayAmplitude: pick(profile.sway),
    swaySpeed: pick(profile.swaySpeed),
    swayPhase: nextRandom(rng) * Math.PI * 2,
    spriteIndex,
    radius: (sizes[spriteIndex] * scale) / 2 + SPRITE_PADDING_CSS,
  }
}

/**
 * Deterministically create the particle field: the same inputs (including
 * seed) always produce the exact same particles, spread evenly across the
 * viewport so the first painted frame already looks settled (no spawn-in
 * burst from one corner).
 */
export function createParticleState(options: CreateParticleStateOptions): AmbientParticleState {
  const season = normalizeSeasonId(options.season)
  const preset = getSeasonPreset(season)
  const state: AmbientParticleState = {
    season,
    motif: preset.particleMotif,
    level: normalizeAmbientEffectsLevel(options.level),
    appearance: options.appearance ?? 'day',
    width: Math.max(1, options.width),
    height: Math.max(1, options.height),
    target: 0,
    particles: [],
    rngState: 0,
    elapsedMs: 0,
  }
  const rng = { rngState: (options.seed ?? 1) >>> 0 }
  state.target = resolveDensityTarget(state.season, state.level, state.width)
  while (state.particles.length < state.target) {
    state.particles.push(spawnParticle(state, rng))
  }
  state.rngState = rng.rngState
  return state
}

/** Add/remove particles until the field matches its target again. */
export function syncParticleCount(state: AmbientParticleState): void {
  const rng = { rngState: state.rngState }
  while (state.particles.length < state.target) {
    state.particles.push(spawnParticle(state, rng))
  }
  if (state.particles.length > state.target) {
    state.particles.length = state.target
  }
  state.rngState = rng.rngState
}

/**
 * Adapt to a viewport change: re-wrap strays into the new bounds and re-sync
 * the density target (crossing the 768 px breakpoint swaps mobile ↔ desktop
 * caps). Deterministic for a given state + size.
 */
export function resizeParticleState(
  state: AmbientParticleState,
  width: number,
  height: number,
): void {
  state.width = Math.max(1, width)
  state.height = Math.max(1, height)
  state.target = resolveDensityTarget(state.season, state.level, state.width)
  for (const particle of state.particles) {
    wrapParticle(state, particle)
  }
  syncParticleCount(state)
}

/**
 * Wrap a particle around the viewport edges. The margin is the particle's own
 * radius, so a sprite exits fully before it re-enters on the opposite side —
 * nothing ever pops in mid-screen (the "smooth" in wrap).
 */
function wrapParticle(state: AmbientParticleState, particle: AmbientParticle): void {
  const spanX = state.width + particle.radius * 2
  while (particle.x < -particle.radius) particle.x += spanX
  while (particle.x > state.width + particle.radius) particle.x -= spanX
  const spanY = state.height + particle.radius * 2
  while (particle.y < -particle.radius) particle.y += spanY
  while (particle.y > state.height + particle.radius) particle.y -= spanY
}

/**
 * Advance the simulation by `dtMs`, clamped to [0, MAX_STEP_MS]: a stalled tab
 * or a debugging breakpoint can hand us a huge delta, and particles must
 * never teleport across the screen because of it. Pure function of the clamped
 * delta — no wall clock — so equal step sequences give equal positions.
 */
export function stepParticles(state: AmbientParticleState, dtMs: number): void {
  const dt = Math.min(Math.max(dtMs, 0), MAX_STEP_MS)
  if (dt === 0) return
  state.elapsedMs += dt
  const seconds = dt / 1000
  const t = state.elapsedMs / 1000
  for (const particle of state.particles) {
    const sway = Math.sin(particle.swayPhase + t * particle.swaySpeed) * particle.swayAmplitude
    particle.x += (particle.vx + sway) * seconds
    particle.y += particle.vy * seconds
    particle.angle += particle.spin * seconds
    wrapParticle(state, particle)
  }
}

/* ------------------------------------------------------------------ *
 * Off-screen sprite buffers                                           *
 * ------------------------------------------------------------------ */

export interface MotifSprite {
  canvas: HTMLCanvasElement
  /** The variant's base diameter in CSS px (draw size before per-particle scale). */
  size: number
}

function hexToRgba(hex: string, alpha: number): string {
  const value = hex.replace('#', '')
  const r = Number.parseInt(value.slice(0, 2), 16)
  const g = Number.parseInt(value.slice(2, 4), 16)
  const b = Number.parseInt(value.slice(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function paintSoftDot(
  context: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  hex: string,
  alpha: number,
): void {
  const gradient = context.createRadialGradient(cx, cy, 0, cx, cy, radius)
  gradient.addColorStop(0, hexToRgba(hex, Math.min(1, alpha + 0.08)))
  gradient.addColorStop(0.55, hexToRgba(hex, alpha))
  gradient.addColorStop(1, hexToRgba(hex, 0))
  context.fillStyle = gradient
  context.beginPath()
  context.arc(cx, cy, radius, 0, Math.PI * 2)
  context.fill()
}

function paintMotifSprite(
  context: CanvasRenderingContext2D,
  motif: ParticleMotif,
  inks: MotifInks,
  cx: number,
  cy: number,
  radius: number,
): void {
  const fill = hexToRgba(inks.fill, inks.fillAlpha)
  const detail = hexToRgba(inks.detail, inks.detailAlpha)

  switch (motif) {
    case 'dust': {
      paintSoftDot(context, cx, cy, radius, inks.fill, inks.fillAlpha)
      break
    }
    case 'snow': {
      context.fillStyle = fill
      context.beginPath()
      context.arc(cx, cy, radius, 0, Math.PI * 2)
      context.fill()
      // Crescent highlight, off-center like the hero window snowflakes.
      context.fillStyle = detail
      context.beginPath()
      context.arc(cx - radius * 0.3, cy - radius * 0.3, radius * 0.35, 0, Math.PI * 2)
      context.fill()
      break
    }
    case 'petals': {
      context.fillStyle = fill
      context.beginPath()
      context.moveTo(cx, cy - radius)
      context.quadraticCurveTo(cx + radius * 0.9, cy - radius * 0.15, cx, cy + radius)
      context.quadraticCurveTo(cx - radius * 0.9, cy - radius * 0.15, cx, cy - radius)
      context.closePath()
      context.fill()
      // The cel vein down the middle.
      context.strokeStyle = detail
      context.lineWidth = Math.max(0.6, radius * 0.14)
      context.beginPath()
      context.moveTo(cx, cy - radius * 0.7)
      context.quadraticCurveTo(cx + radius * 0.12, cy, cx, cy + radius * 0.7)
      context.stroke()
      break
    }
    case 'sun-motes': {
      paintSoftDot(context, cx, cy, radius, inks.fill, inks.fillAlpha)
      // A bright warm core, like light caught in the window haze.
      context.fillStyle = detail
      context.beginPath()
      context.arc(cx, cy, radius * 0.35, 0, Math.PI * 2)
      context.fill()
      break
    }
    case 'leaves': {
      context.fillStyle = fill
      context.beginPath()
      context.moveTo(cx - radius, cy)
      context.quadraticCurveTo(
        cx - radius * 0.2,
        cy - radius * 0.85,
        cx + radius,
        cy - radius * 0.1,
      )
      context.quadraticCurveTo(cx + radius * 0.4, cy + radius * 0.6, cx - radius, cy)
      context.closePath()
      context.fill()
      // The cel midrib.
      context.strokeStyle = detail
      context.lineWidth = Math.max(0.6, radius * 0.12)
      context.beginPath()
      context.moveTo(cx - radius * 0.8, cy)
      context.quadraticCurveTo(cx, cy - radius * 0.25, cx + radius * 0.8, cy - radius * 0.08)
      context.stroke()
      break
    }
  }
}

/**
 * Pre-render every size variant of a motif onto its own tiny off-screen
 * canvas (research.md §5): the per-frame cost collapses to one `drawImage`
 * blit, and colors can be refreshed on `appearancechange` by just building a
 * new set. Returns `[]` where no 2D canvas exists (Node, jsdom) so callers
 * simply draw nothing instead of crashing.
 */
export function createOffscreenMotifSprites(
  motif: ParticleMotif,
  appearance: ParticleAppearance,
  dpr: number,
): MotifSprite[] {
  if (typeof document === 'undefined') return []
  const scale = clampDpr(dpr)
  const inks = MOTIF_INKS[motif][appearance]
  return MOTIF_SPRITE_SIZES[motif].map((size) => {
    const cssSize = size + SPRITE_PADDING_CSS * 2
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.ceil(cssSize * scale))
    canvas.height = Math.max(1, Math.ceil(cssSize * scale))
    const context = canvas.getContext('2d')
    if (context) {
      context.scale(scale, scale)
      paintMotifSprite(context, motif, inks, cssSize / 2, cssSize / 2, size / 2)
    }
    return { canvas, size }
  })
}

/**
 * Clear and redraw the whole field. Expects the context to already carry the
 * DPR transform (set once by the owner component); sprites draw in CSS px.
 */
export function drawParticles(
  context: CanvasRenderingContext2D,
  state: AmbientParticleState,
  sprites: readonly MotifSprite[],
): void {
  context.clearRect(0, 0, state.width, state.height)
  if (sprites.length === 0) return
  for (const particle of state.particles) {
    const sprite = sprites[particle.spriteIndex % sprites.length]
    if (!sprite) continue
    const size = (sprite.size + SPRITE_PADDING_CSS * 2) * particle.scale
    context.save()
    context.translate(particle.x, particle.y)
    if (particle.angle !== 0) context.rotate(particle.angle)
    context.drawImage(sprite.canvas, -size / 2, -size / 2, size, size)
    context.restore()
  }
}
