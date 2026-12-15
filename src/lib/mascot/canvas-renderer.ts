import { CONCEPT_C_PALETTE, SEASON_ACCENT_PIN } from './concept-c-parts'
import type { MascotRigState, MascotSkeletonPose } from './rig'

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

function drawLimbSegment(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  length: number,
  width: number,
  fill: string,
) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  roundRectPath(ctx, -width / 2, 0, width, length, width / 2)
  ctx.fillStyle = fill
  ctx.fill()
  ctx.lineWidth = 2.1
  ctx.strokeStyle = CONCEPT_C_PALETTE.outline
  ctx.stroke()
  ctx.restore()
}

function drawSunglasses(ctx: CanvasRenderingContext2D, scale = 1) {
  ctx.save()
  ctx.scale(scale, scale)
  ctx.fillStyle = CONCEPT_C_PALETTE.sunglassesLens
  ctx.strokeStyle = CONCEPT_C_PALETTE.sunglassesFrame
  ctx.lineWidth = 2

  roundRectPath(ctx, -18, -7, 15, 11, 4)
  ctx.fill()
  ctx.stroke()

  roundRectPath(ctx, 3, -7, 15, 11, 4)
  ctx.fill()
  ctx.stroke()

  ctx.beginPath()
  ctx.moveTo(-3, -3)
  ctx.lineTo(3, -3)
  ctx.stroke()
  ctx.restore()
}

/**
 * Zero-allocation 2D Canvas cut-out renderer synchronized with `MascotRigState`
 * (`widthCss` × `heightCss`, typically 200×260 on desktop, 112×140 on mobile).
 */
export function drawMascotCanvas(
  ctx: CanvasRenderingContext2D,
  widthCss: number,
  heightCss: number,
  state: MascotRigState,
  skeleton: MascotSkeletonPose,
): void {
  ctx.clearRect(0, 0, widthCss, heightCss)

  const uniformScale = Math.min(widthCss / 160, heightCss / 210)
  ctx.save()
  ctx.translate(widthCss / 2, heightCss - 12 * uniformScale)
  ctx.scale(uniformScale * state.facing, uniformScale)

  const p = CONCEPT_C_PALETTE
  const isNight = state.mood === 'night'

  // Contact shadow ellipse anchored on the perch/dock baseline
  ctx.beginPath()
  ctx.ellipse(0, 2, 34, 6, 0, 0, Math.PI * 2)
  ctx.fillStyle = isNight ? 'rgba(6, 10, 16, 0.45)' : 'rgba(28, 38, 41, 0.16)'
  ctx.fill()

  ctx.translate(0, -104 + skeleton.breatheY)

  // --- Legs & Sneakers ---
  ctx.save()
  ctx.translate(-11, 46)
  ctx.rotate(skeleton.legAngleL)
  drawLimbSegment(ctx, 0, 0, 0, 44, 15, p.trousersShade)
  roundRectPath(ctx, -9, 41, 20, 11, 5)
  ctx.fillStyle = p.shoe
  ctx.fill()
  ctx.lineWidth = 2.1
  ctx.strokeStyle = p.outline
  ctx.stroke()
  ctx.restore()

  ctx.save()
  ctx.translate(11, 46)
  ctx.rotate(skeleton.legAngleR)
  drawLimbSegment(ctx, 0, 0, 0, 44, 15, p.trousers)
  roundRectPath(ctx, -8, 41, 20, 11, 5)
  ctx.fillStyle = p.shoe
  ctx.fill()
  ctx.lineWidth = 2.1
  ctx.strokeStyle = p.outline
  ctx.stroke()
  ctx.restore()

  // --- Torso (white henley + open beige zip jacket + shoulder epaulettes) ---
  ctx.save()
  ctx.rotate(skeleton.torsoTilt)

  // Left (back) arm behind torso
  ctx.save()
  ctx.translate(-24, 6)
  ctx.rotate(skeleton.armAngleL)
  drawLimbSegment(ctx, 0, 0, 0, 24, 13, p.jacketShade)
  ctx.translate(0, 22)
  ctx.rotate(skeleton.forearmAngleL)
  drawLimbSegment(ctx, 0, 0, 0, 20, 11, p.jacketShade)
  ctx.beginPath()
  ctx.arc(0, 22, 6, 0, Math.PI * 2)
  ctx.fillStyle = p.skinShade
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = p.outline
  ctx.stroke()
  ctx.restore()

  // White henley core
  roundRectPath(ctx, -20, 0, 40, 50, 10)
  ctx.fillStyle = p.henley
  ctx.fill()
  ctx.lineWidth = 2.2
  ctx.strokeStyle = p.outline
  ctx.stroke()

  // Henley placket & buttons
  ctx.beginPath()
  ctx.moveTo(0, 2)
  ctx.lineTo(0, 18)
  ctx.lineWidth = 1.6
  ctx.strokeStyle = p.henleyShade
  ctx.stroke()

  // Beige jacket side panels
  roundRectPath(ctx, -25, -1, 17, 50, 7)
  ctx.fillStyle = p.jacket
  ctx.fill()
  ctx.strokeStyle = p.outline
  ctx.lineWidth = 2.2
  ctx.stroke()

  roundRectPath(ctx, 8, -1, 17, 50, 7)
  ctx.fillStyle = p.jacket
  ctx.fill()
  ctx.stroke()

  // Epaulettes + tiny season accent pin
  roundRectPath(ctx, -27, -3, 14, 7, 3)
  ctx.fillStyle = p.jacketShade
  ctx.fill()
  ctx.stroke()
  roundRectPath(ctx, 13, -3, 14, 7, 3)
  ctx.fill()
  ctx.stroke()

  ctx.beginPath()
  ctx.arc(16, 12, 3.2, 0, Math.PI * 2)
  ctx.fillStyle = SEASON_ACCENT_PIN[state.season] ?? SEASON_ACCENT_PIN.default
  ctx.fill()

  // Night mode: silver sunglasses clipped neatly to the henley collar
  if (state.sunglassesMode === 'clipped') {
    ctx.save()
    ctx.translate(1, 19)
    ctx.rotate(1.48)
    drawSunglasses(ctx, 0.56)
    ctx.restore()
  }

  // --- Head ---
  ctx.save()
  ctx.translate(0, -14 + skeleton.headBobY)
  ctx.rotate(skeleton.headTilt)

  // Neck
  roundRectPath(ctx, -7, 4, 14, 14, 4)
  ctx.fillStyle = p.skinShade
  ctx.fill()

  // Hair back volume
  ctx.beginPath()
  ctx.arc(0, -20, 27, Math.PI * 0.9, Math.PI * 2.1)
  ctx.fillStyle = p.hair
  ctx.fill()

  // Face
  roundRectPath(ctx, -23, -36, 46, 46, 20)
  ctx.fillStyle = p.skin
  ctx.fill()
  ctx.lineWidth = 2.3
  ctx.strokeStyle = isNight ? p.nightRim : p.outline
  ctx.stroke()

  // Hair fringe lock (Concept C)
  ctx.beginPath()
  ctx.moveTo(-24, -22)
  ctx.quadraticCurveTo(-12, -46, 18, -38)
  ctx.quadraticCurveTo(28, -28, 22, -16)
  ctx.quadraticCurveTo(6, -30, -10, -22)
  ctx.closePath()
  ctx.fillStyle = p.hair
  ctx.fill()
  ctx.lineWidth = 2.1
  ctx.strokeStyle = p.outline
  ctx.stroke()

  // Eyes + gaze + blink
  const eyeScaleY = Math.max(0.08, 1 - state.blinkFactor)
  const gx = state.gazeX * 2.4
  const gy = state.gazeY * 1.8

  for (const ex of [-9, 9]) {
    ctx.save()
    ctx.translate(ex, -14)
    ctx.scale(1, eyeScaleY)
    ctx.beginPath()
    ctx.arc(0, 0, 4.2, 0, Math.PI * 2)
    ctx.fillStyle = '#FFFFFF'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(gx * 0.65, gy * 0.65, 2.3, 0, Math.PI * 2)
    ctx.fillStyle = '#251B16'
    ctx.fill()
    ctx.restore()
  }

  // Mouth (smile or yawn)
  ctx.beginPath()
  if (skeleton.mouthOpen > 0.15) {
    ctx.ellipse(0, -1, 5.5, 2 + skeleton.mouthOpen * 6.5, 0, 0, Math.PI * 2)
    ctx.fillStyle = '#6A302B'
    ctx.fill()
    ctx.lineWidth = 1.6
    ctx.strokeStyle = p.outline
    ctx.stroke()
  } else {
    ctx.arc(0, -4, 7, 0.2, Math.PI - 0.2)
    ctx.lineWidth = 2
    ctx.strokeStyle = p.outline
    ctx.stroke()
  }

  // Daylight: silver navigator sunglasses worn over eyes
  if (state.sunglassesMode === 'worn') {
    ctx.save()
    ctx.translate(gx * 0.35, -14 + gy * 0.35)
    drawSunglasses(ctx, 1)
    ctx.restore()
  }

  ctx.restore() // head

  // --- Right (front) arm + Night/Coffee mug ---
  ctx.save()
  ctx.translate(22, 6)
  ctx.rotate(skeleton.armAngleR)
  drawLimbSegment(ctx, 0, 0, 0, 24, 13, p.jacket)
  ctx.translate(0, 22)
  ctx.rotate(skeleton.forearmAngleR)
  drawLimbSegment(ctx, 0, 0, 0, 19, 11, p.jacket)
  ctx.beginPath()
  ctx.arc(0, 21, 6, 0, Math.PI * 2)
  ctx.fillStyle = p.skin
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = p.outline
  ctx.stroke()

  if (state.holdingMug) {
    ctx.save()
    ctx.translate(6, 17)
    ctx.rotate(-skeleton.armAngleR - skeleton.forearmAngleR)
    roundRectPath(ctx, -7, -11, 14, 15, 3)
    ctx.fillStyle = p.mugBody
    ctx.fill()
    ctx.lineWidth = 1.8
    ctx.strokeStyle = p.outline
    ctx.stroke()
    ctx.fillStyle = p.mugCoffee
    ctx.fillRect(-5, -10, 10, 3)
    ctx.restore()
  }
  ctx.restore()

  ctx.restore() // torso
  ctx.restore() // root
}
