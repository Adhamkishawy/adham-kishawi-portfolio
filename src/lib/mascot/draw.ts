/**
 * Feature 006 (T006): the renderer. Draws the rig with PLACEHOLDER art (simple
 * vector shapes in the locked palette of concepts/concept-c-mascot-pop.png) so
 * the runtime is complete before the final painted parts exist. A part can be
 * replaced without code by listing it in `/mascot/manifest.json` (see
 * `loadArtOverrides` and specs/006-mascot-runtime/quickstart.md).
 *
 * Canvas-only module: import it from client code, never from a server component.
 */
import {
  RIG_PARTS,
  type Pose,
  type RigPartName,
  type PartTransform,
} from './rig'

/** The canvas is this many figure units wide/tall; the origin is the floor point under the feet. */
export const CANVAS_UNITS = { width: 200, height: 224 } as const
export const ORIGIN = { x: 100, y: 216 } as const

const PALETTE = {
  line: '#3A2A20',
  jacket: '#DCC6A3',
  jacketShade: '#C9B08A',
  henley: '#FBF7EE',
  trousers: '#7A5236',
  shoe: '#1E1A18',
  skin: '#C99970',
  hair: '#2B1D14',
  silver: '#A9B4BC',
  lens: '#2C3338',
  mug: '#F2E8D9',
} as const

type Face = Pose['face']

export type ArtOverride = {
  image: HTMLImageElement
  /** Offset of the image's top-left from the part pivot, in figure units. */
  x: number
  y: number
  width: number
  height: number
}
export type ArtOverrides = Partial<Record<RigPartName, ArtOverride>>

type Affine = [number, number, number, number, number, number]

function multiply(m: Affine, n: Affine): Affine {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ]
}

function local(pivotX: number, pivotY: number, t: PartTransform): Affine {
  const cos = Math.cos(t.rot)
  const sin = Math.sin(t.rot)
  return [cos, sin, -sin, cos, pivotX + t.x, pivotY + t.y]
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function fillStroke(ctx: CanvasRenderingContext2D, fill: string): void {
  ctx.fillStyle = fill
  ctx.fill()
  ctx.stroke()
}

type PartDrawer = (ctx: CanvasRenderingContext2D, face: Face) => void

// Each drawer paints in the part's local space: origin = its pivot, hanging down.
const DRAWERS: Record<RigPartName, PartDrawer> = {
  pelvis(ctx) {
    roundRect(ctx, -21, -6, 42, 20, 6)
    fillStroke(ctx, PALETTE.trousers)
  },
  torso(ctx) {
    roundRect(ctx, -22, -62, 44, 64, 10)
    fillStroke(ctx, PALETTE.jacket)
    // henley V and zip
    ctx.beginPath()
    ctx.moveTo(-8, -62)
    ctx.lineTo(0, -44)
    ctx.lineTo(8, -62)
    ctx.closePath()
    fillStroke(ctx, PALETTE.henley)
    ctx.beginPath()
    ctx.moveTo(0, -44)
    ctx.lineTo(0, 0)
    ctx.stroke()
    // epaulettes
    ctx.fillStyle = PALETTE.jacketShade
    ctx.fillRect(-22, -62, 9, 4)
    ctx.fillRect(13, -62, 9, 4)
  },
  head(ctx, face) {
    // neck
    ctx.fillStyle = PALETTE.skin
    ctx.fillRect(-6, -8, 12, 10)
    // head
    ctx.beginPath()
    ctx.ellipse(0, -26, 19, 22, 0, 0, Math.PI * 2)
    fillStroke(ctx, PALETTE.skin)
    // ears
    ctx.beginPath()
    ctx.ellipse(-19, -24, 3.5, 5, 0, 0, Math.PI * 2)
    ctx.ellipse(19, -24, 3.5, 5, 0, 0, Math.PI * 2)
    fillStroke(ctx, PALETTE.skin)
    // eyes (hidden behind the glasses when they are on; the glasses part draws on top)
    const open = 1 - face.eyeClosed
    ctx.fillStyle = PALETTE.line
    for (const sx of [-8, 8]) {
      ctx.beginPath()
      ctx.ellipse(sx + face.lookX * 2, -26 + face.lookY * 1.5, 2.2, 3 * open + 0.3, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    // mouth: smile, opens for a yawn
    ctx.beginPath()
    if (face.mouthOpen > 0.05) {
      ctx.ellipse(0, -11, 5, 2 + 6 * face.mouthOpen, 0, 0, Math.PI * 2)
      ctx.fillStyle = '#6B2D2D'
      ctx.fill()
      ctx.stroke()
    } else {
      ctx.arc(0, -14, 6, 0.15 * Math.PI, 0.85 * Math.PI)
      ctx.stroke()
    }
  },
  hair(ctx) {
    ctx.beginPath()
    ctx.moveTo(-20, -30)
    ctx.quadraticCurveTo(-22, -56, 0, -52)
    ctx.quadraticCurveTo(22, -56, 20, -30)
    ctx.quadraticCurveTo(10, -42, 0, -40)
    ctx.quadraticCurveTo(-10, -42, -20, -30)
    ctx.closePath()
    fillStroke(ctx, PALETTE.hair)
  },
  glasses(ctx) {
    // pivot sits at eye level, centered
    ctx.lineWidth = 2
    for (const sx of [-9, 9]) {
      roundRect(ctx, sx - 8, -6, 16, 11, 4)
      fillStroke(ctx, PALETTE.lens)
    }
    ctx.beginPath()
    ctx.moveTo(-1, -2)
    ctx.lineTo(1, -2)
    ctx.stroke()
    ctx.strokeStyle = PALETTE.silver
    ctx.beginPath()
    ctx.moveTo(-17, -3)
    ctx.lineTo(-19, -3)
    ctx.moveTo(17, -3)
    ctx.lineTo(19, -3)
    ctx.stroke()
  },
  glassesClip(ctx) {
    // sunglasses clipped to the collar: small, hanging
    ctx.lineWidth = 1.5
    for (const sx of [-5, 5]) {
      roundRect(ctx, sx - 4.5, 0, 9, 6, 2)
      fillStroke(ctx, PALETTE.lens)
    }
    ctx.beginPath()
    ctx.moveTo(-1, 2)
    ctx.lineTo(1, 2)
    ctx.stroke()
  },
  armUpperL: upperArm,
  armUpperR: upperArm,
  armLowerL: lowerArm,
  armLowerR: lowerArm,
  mug(ctx) {
    roundRect(ctx, -6, -2, 12, 14, 2)
    fillStroke(ctx, PALETTE.mug)
    ctx.beginPath()
    ctx.arc(7, 5, 4, -Math.PI / 2, Math.PI / 2)
    ctx.stroke()
  },
  thighL: thigh,
  thighR: thigh,
  shinL: shin,
  shinR: shin,
}

function upperArm(ctx: CanvasRenderingContext2D): void {
  roundRect(ctx, -7, -4, 14, 38, 7)
  fillStroke(ctx, PALETTE.jacket)
}
function lowerArm(ctx: CanvasRenderingContext2D): void {
  roundRect(ctx, -6, -3, 12, 28, 6)
  fillStroke(ctx, PALETTE.jacket)
  ctx.beginPath()
  ctx.arc(0, 27, 6, 0, Math.PI * 2)
  fillStroke(ctx, PALETTE.skin)
}
function thigh(ctx: CanvasRenderingContext2D): void {
  roundRect(ctx, -9, -4, 18, 52, 8)
  fillStroke(ctx, PALETTE.trousers)
}
function shin(ctx: CanvasRenderingContext2D): void {
  roundRect(ctx, -7.5, -3, 15, 42, 7)
  fillStroke(ctx, PALETTE.trousers)
  ctx.beginPath()
  ctx.ellipse(4, 41, 12, 5, 0, 0, Math.PI * 2)
  fillStroke(ctx, PALETTE.shoe)
}

const DRAW_ORDER = [...RIG_PARTS].sort((a, b) => a.z - b.z)

export type DrawOptions = {
  /** Pixels per figure unit (includes devicePixelRatio). */
  scale: number
  facing: 1 | -1
  /** 0..1 warm lamp rim light. */
  rim: number
  /** 0..1 whole-figure opacity. */
  alpha: number
  overrides?: ArtOverrides
}

export function drawFigure(ctx: CanvasRenderingContext2D, pose: Pose, options: DrawOptions): void {
  const { scale, facing } = options
  const canvas = ctx.canvas
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  if (options.alpha <= 0.01) return

  ctx.globalAlpha = options.alpha
  ctx.lineWidth = 1.6
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.strokeStyle = PALETTE.line

  // World matrices, parents before children (RIG_PARTS is ordered that way).
  const world = new Map<RigPartName, Affine>()
  const root: Affine = [scale * facing, 0, 0, scale, ORIGIN.x * scale, ORIGIN.y * scale]
  for (const def of RIG_PARTS) {
    const parent = def.parent ? (world.get(def.parent) as Affine) : root
    world.set(def.name, multiply(parent, local(def.pivot[0], def.pivot[1], pose.parts[def.name])))
  }

  for (const def of DRAW_ORDER) {
    const t = pose.parts[def.name]
    if (t.alpha <= 0.01) continue
    const m = world.get(def.name) as Affine
    ctx.setTransform(m[0], m[1], m[2], m[3], m[4], m[5])
    ctx.globalAlpha = options.alpha * t.alpha
    const override = options.overrides?.[def.name]
    if (override) {
      ctx.drawImage(override.image, override.x, override.y, override.width, override.height)
    } else {
      DRAWERS[def.name](ctx, pose.face)
    }
  }

  // Lamp-on rim light: a warm wash only where the figure was already painted.
  if (options.rim > 0.01) {
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalAlpha = 0.32 * options.rim * options.alpha
    ctx.globalCompositeOperation = 'source-atop'
    const g = ctx.createLinearGradient(canvas.width, 0, canvas.width * 0.35, 0)
    g.addColorStop(0, '#FFB45A')
    g.addColorStop(1, 'rgba(255,180,90,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.globalCompositeOperation = 'source-over'
  }
  ctx.globalAlpha = 1
}

type ManifestShape = {
  parts?: Partial<
    Record<
      RigPartName,
      { src: string; x?: number; y?: number; width: number; height: number }
    >
  >
}

/**
 * Optional final art: `/mascot/manifest.json` lists part images that replace
 * the placeholder per part. Any failure (no manifest, bad JSON, image error)
 * silently keeps the placeholder for that part (FR-016/FR-018).
 */
export async function loadArtOverrides(base = '/mascot/manifest.json'): Promise<ArtOverrides> {
  try {
    const res = await fetch(base, { cache: 'force-cache' })
    if (!res.ok) return {}
    const manifest = (await res.json()) as ManifestShape
    const out: ArtOverrides = {}
    await Promise.all(
      Object.entries(manifest.parts ?? {}).map(async ([name, def]) => {
        if (!def?.src) return
        const image = new Image()
        image.decoding = 'async'
        image.src = def.src
        try {
          await image.decode()
          out[name as RigPartName] = {
            image,
            x: def.x ?? -def.width / 2,
            y: def.y ?? 0,
            width: def.width,
            height: def.height,
          }
        } catch {
          // keep the placeholder
        }
      }),
    )
    return out
  } catch {
    return {}
  }
}
