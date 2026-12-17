/**
 * Feature 006 (T002): the mascot rig. A cut-out skeleton: a fixed part manifest
 * (parent, pivot, draw order) and `solvePose()`, a PURE function that turns the
 * high-level animation inputs into one transform per part. No canvas here, so
 * everything is unit-testable and the renderer (draw.ts) stays dumb.
 *
 * Units: figure space, y grows DOWN, the origin is the point on the floor under
 * the feet, the figure is ~200 units tall. A part's art hangs DOWN from its
 * pivot at rotation 0; a positive rotation swings it clockwise on screen.
 * The figure faces +x (the renderer flips for facing -1).
 */

export const RIG_PART_NAMES = [
  'pelvis',
  'torso',
  'head',
  'hair',
  'glasses',
  'glassesClip',
  'armUpperL',
  'armLowerL',
  'armUpperR',
  'armLowerR',
  'mug',
  'thighL',
  'shinL',
  'thighR',
  'shinR',
] as const

export type RigPartName = (typeof RIG_PART_NAMES)[number]

export type RigPartDef = {
  name: RigPartName
  parent: RigPartName | null
  /** Pivot relative to the parent's pivot, in figure units. */
  pivot: readonly [number, number]
  /** Draw order, low first (behind). */
  z: number
}

/** Hip height 92 + torso 62 + neck/head ~46 = ~200. */
export const FIGURE_HEIGHT = 200
export const FIGURE_WIDTH = 120
/** The pelvis rests this far above the floor when standing. */
export const HIP_HEIGHT = 92

export const RIG_PARTS: readonly RigPartDef[] = [
  { name: 'pelvis', parent: null, pivot: [0, -HIP_HEIGHT], z: 5 },
  { name: 'torso', parent: 'pelvis', pivot: [0, 0], z: 6 },
  { name: 'head', parent: 'torso', pivot: [0, -62], z: 8 },
  { name: 'hair', parent: 'head', pivot: [0, 0], z: 10 },
  { name: 'glasses', parent: 'head', pivot: [0, -22], z: 9 },
  { name: 'glassesClip', parent: 'torso', pivot: [11, -56], z: 7 },
  { name: 'armUpperL', parent: 'torso', pivot: [-24, -54], z: 2 },
  { name: 'armLowerL', parent: 'armUpperL', pivot: [0, 30], z: 2 },
  { name: 'armUpperR', parent: 'torso', pivot: [24, -54], z: 11 },
  { name: 'armLowerR', parent: 'armUpperR', pivot: [0, 30], z: 11 },
  { name: 'mug', parent: 'armLowerR', pivot: [0, 26], z: 12 },
  { name: 'thighL', parent: 'pelvis', pivot: [-11, 0], z: 3 },
  { name: 'shinL', parent: 'thighL', pivot: [0, 46], z: 3 },
  { name: 'thighR', parent: 'pelvis', pivot: [11, 0], z: 4 },
  { name: 'shinR', parent: 'thighR', pivot: [0, 46], z: 4 },
]

export type PartTransform = {
  /** Rotation in radians, added to the part's rest rotation (0). */
  rot: number
  /** Extra translation in figure units (used by the pelvis for bob / sitting). */
  x: number
  y: number
  /** 0..1 visibility (cross-fades for glasses, mug, clip). */
  alpha: number
}

export type Look = {
  /** -1..1 where the eyes/head point (x = toward the facing direction). */
  x: number
  y: number
}

export type PoseInput = {
  /** Seconds, monotonically increasing (drives breathing and wave wiggle). */
  t: number
  /** 0..1 how hard he is walking. */
  walk: number
  /** Radians, advances with distance walked. */
  walkPhase: number
  /** 0..1 right arm raised and waving. */
  wave: number
  /** 0..1 sitting on the floor (seated pose). */
  sit: number
  /** 0..1 yawn (mouth open, head back, eyes squeezing shut). */
  yawn: number
  /** 0..1 how much the sunglasses are on his face (rest = on the collar). */
  glassesOn: number
  /** 0..1 the mug is in his hand. */
  mug: number
  /** 0..1 eyes shut (blink). */
  blink: number
  look: Look
}

export type Pose = {
  parts: Record<RigPartName, PartTransform>
  /** 0..1 each, consumed by the face drawing. */
  face: { eyeClosed: number; mouthOpen: number; lookX: number; lookY: number }
}

export const NEUTRAL_INPUT: PoseInput = {
  t: 0,
  walk: 0,
  walkPhase: 0,
  wave: 0,
  sit: 0,
  yawn: 0,
  glassesOn: 1,
  mug: 0,
  blink: 0,
  look: { x: 0, y: 0 },
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v
}

function mix(a: number, b: number, k: number): number {
  return a + (b - a) * k
}

function identity(): PartTransform {
  return { rot: 0, x: 0, y: 0, alpha: 1 }
}

/** Where on the floor the pelvis sits while seated (hips almost on the floor). */
const SEATED_HIP_HEIGHT = 16

export function solvePose(input: PoseInput): Pose {
  const walk = clamp01(input.walk)
  const sit = clamp01(input.sit)
  const wave = clamp01(input.wave)
  const yawn = clamp01(input.yawn)
  const walkAmount = walk * (1 - sit)
  const ph = input.walkPhase

  const parts = {} as Record<RigPartName, PartTransform>
  for (const name of RIG_PART_NAMES) parts[name] = identity()

  // Breathing: a slow 1 unit chest rise; walking adds a vertical bob.
  const breathe = Math.sin(input.t * 1.6)
  const bob = -Math.abs(Math.sin(ph)) * 4 * walkAmount
  parts.pelvis.y = mix(0, HIP_HEIGHT - SEATED_HIP_HEIGHT, sit) + bob
  parts.torso.y = breathe * 0.8
  parts.torso.rot = Math.sin(ph) * 0.04 * walkAmount - 0.05 * sit

  // Legs: opposite swing while walking, knees bend on the back swing. Seated
  // = both thighs forward (negative = toward the facing side), shins nearly flat.
  const swingR = Math.sin(ph)
  const swingL = Math.sin(ph + Math.PI)
  const kneeR = Math.max(0, -Math.cos(ph)) * 0.7
  const kneeL = Math.max(0, Math.cos(ph)) * 0.7
  parts.thighR.rot = mix(-swingR * 0.55 * walkAmount, -1.5, sit)
  parts.shinR.rot = mix(kneeR * walkAmount, 0.12, sit)
  parts.thighL.rot = mix(-swingL * 0.55 * walkAmount, -1.4, sit)
  parts.shinL.rot = mix(kneeL * walkAmount, 0.2, sit)

  // Arms: counter-swing while walking; the right arm lifts to wave.
  parts.armUpperL.rot = swingR * 0.5 * walkAmount + 0.06 + sit * -0.5
  parts.armLowerL.rot = -0.15 - 0.25 * walkAmount - sit * 0.6
  const rightBase = swingL * 0.5 * walkAmount - 0.06 - sit * 0.6
  parts.armUpperR.rot = mix(rightBase, 2.55, wave)
  parts.armLowerR.rot = mix(0.15 + 0.2 * walkAmount - sit * 0.6, -0.4 + Math.sin(input.t * 11) * 0.45, wave)

  // Head: look direction, yawn tilts it back; eyes drift with the look vector.
  const lookX = Math.max(-1, Math.min(1, input.look.x))
  const lookY = Math.max(-1, Math.min(1, input.look.y))
  parts.head.rot = lookX * 0.2 - yawn * 0.22
  parts.head.y = lookY * 1.5

  // Accessories cross-fade: glasses on the face vs clipped to the collar.
  const glasses = clamp01(input.glassesOn)
  parts.glasses.alpha = glasses
  parts.glassesClip.alpha = 1 - glasses
  parts.mug.alpha = clamp01(input.mug)
  // The mug only makes sense in the hand that is not waving.
  if (wave > 0.5) parts.mug.alpha *= 1 - wave

  return {
    parts,
    face: {
      eyeClosed: clamp01(Math.max(input.blink, yawn * 0.8)),
      mouthOpen: yawn,
      lookX,
      lookY,
    },
  }
}
