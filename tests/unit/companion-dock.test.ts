import { existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

import { createActor } from 'xstate'
import { describe, expect, it } from 'vitest'

import {
  MASCOT_GRAVITY,
  MASCOT_POSES,
  MASCOT_WALK_CYCLE,
  chooseClearFloorX,
  chooseClearPerchX,
  companionDockMachine,
  isBigFigureInView,
  poseForActivity,
  rectsOverlap,
  resolveRouteHint,
  restStance,
  selectBestPerch,
  shouldShowCompanionDock,
  sitWith,
  stepMascotPhysics,
  type MascotPoseId,
} from '@/lib/companion-dock'
import {
  computeAliveIdle,
  computeContactShadow,
  computeWalkGait,
  createPendulum,
  createSquashSpring,
  impulseSquash,
  stepCollarPendulum,
  stepMascotParticle,
  stepSquashSpring,
  stepWalkVelocity,
} from '@/lib/companion-motion'
import {
  DEFAULT_COMPANION_TOUR,
  STARTER_COMPANION_TOUR_DATA,
  mapCompanionTour,
} from '@/lib/content/companion-tour'

const ROOT = join(import.meta.dirname, '..', '..')

function webpSize(path: string): { width: number; height: number } {
  const b = readFileSync(path)
  expect(b.toString('ascii', 0, 4)).toBe('RIFF')
  expect(b.toString('ascii', 8, 12)).toBe('WEBP')
  const chunk = b.toString('ascii', 12, 16)
  if (chunk === 'VP8 ') {
    return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff }
  }
  if (chunk === 'VP8L') {
    const bits = b.readUInt32LE(21)
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 }
  }
  return { width: b.readUIntLE(24, 3) + 1, height: b.readUIntLE(27, 3) + 1 }
}

describe('Awwwards mascot WebP cutouts (Feature 007 v2)', () => {
  it('ships all 26 WebP sprites at 240x320 within tight byte budgets', () => {
    const ids = Object.keys(MASCOT_POSES) as MascotPoseId[]
    expect(ids).toHaveLength(26)
    expect(MASCOT_WALK_CYCLE).toEqual(['walkA', 'walkB', 'walkC', 'walkB'])
    let totalBytes = 0

    for (const id of ids) {
      const meta = MASCOT_POSES[id]
      const fullPath = join(ROOT, 'public', meta.src)
      expect(existsSync(fullPath), `${id} webp exists`).toBe(true)
      expect(webpSize(fullPath)).toEqual({ width: 240, height: 320 })
      const size = statSync(fullPath).size
      expect(size, `${id} <= 20 KB`).toBeLessThanOrEqual(20 * 1024)
      totalBytes += size
    }
    expect(totalBytes).toBeLessThanOrEqual(220 * 1024)
  })
})

describe('painted acts in the machine (feature 013)', () => {
  const awake = () => {
    const actor = createActor(companionDockMachine).start()
    actor.send({ type: 'SET_MOTION_GATE', gate: 'full' })
    actor.send({ type: 'WAVE_DONE' })
    return { actor, now: () => actor.getSnapshot().context }
  }

  it('plays an act on his feet with its line, then rests', () => {
    const { actor, now } = awake()
    actor.send({ type: 'PLAY_ACT', act: 'tea', line: 'Tea first.', facing: 'left' })
    expect(now()).toMatchObject({ activity: 'act', act: 'tea', bubble: 'Tea first.', facing: 'left' })
    actor.send({ type: 'CALM_DOWN' })
    expect(now()).toMatchObject({ activity: 'idle', act: null, bubble: null })
  })

  it('gets up from the floor before an act on his feet', () => {
    const { actor, now } = awake()
    actor.send(sitWith('groundNap'))
    expect(now().activity).toBe('crouchToSit')
    actor.send({ type: 'FINISH_CROUCH' })
    expect(now()).toMatchObject({ activity: 'act', act: 'groundNap' })
    expect(restStance(now())).toBe('floor')
    actor.send({ type: 'PLAY_ACT', act: 'thanks', line: 'Got it.' })
    expect(now()).toMatchObject({ activity: 'crouchToStand', bubble: null })
    actor.send({ type: 'CALM_DOWN' })
    expect(now()).toMatchObject({ activity: 'act', act: 'thanks', bubble: 'Got it.' })
  })

  it('only changes what is in his hands when he already sits there', () => {
    const { actor, now } = awake()
    actor.send(sitWith('groundLaptop'))
    actor.send({ type: 'FINISH_CROUCH' })
    expect(now().activity).toBe('floorLaptop')
    actor.send(sitWith('groundCards'))
    expect(now()).toMatchObject({ activity: 'act', act: 'groundCards' })
    actor.send(sitWith('edgeSky', 'left'))
    expect(now()).toMatchObject({ activity: 'act', act: 'edgeSky', facing: 'left' })
    actor.send(sitWith('edgeBook'))
    expect(now().activity).toBe('sitBook')
    expect(restStance(now())).toBe('edge')
  })

  it('gestures while he is being asked, with the panel open', () => {
    const { actor, now } = awake()
    actor.send({ type: 'OPEN' })
    actor.send({ type: 'PLAY_ACT', act: 'talk', line: null })
    expect(now()).toMatchObject({ activity: 'act', act: 'talk', dialog: 'prompt' })
  })

  it('never starts an act when hidden or in calm mode', () => {
    const { actor, now } = awake()
    actor.send({ type: 'PLAY_ACT', act: 'phone', line: null })
    expect(now().activity).toBe('act')
    actor.send({ type: 'SET_MOTION_GATE', gate: 'static' })
    expect(now().activity).toBe('idle')
    actor.send({ type: 'PLAY_ACT', act: 'phone', line: null })
    expect(now().activity).toBe('idle')
  })

  it('stands on the sprite of its posture until the painted frames are here', () => {
    expect(poseForActivity('act', false, 'phone')).toBe('idle')
    expect(MASCOT_POSES[poseForActivity('act', false, 'edgePhone')].sitting).toBe(true)
    expect(poseForActivity('act', false, 'groundNap')).toBe('sitFloorCoffee')
  })
})

describe('companionDockMachine (XState v5 living mascot)', () => {
  it('waves once on initial full-motion reveal, then settles to idle and obeys walk/jump/sit', () => {
    const actor = createActor(companionDockMachine).start()
    actor.send({ type: 'SET_MOTION_GATE', gate: 'full' })
    expect(actor.getSnapshot().context.activity).toBe('wave')
    expect(actor.getSnapshot().context.hasWaved).toBe(true)

    actor.send({ type: 'WAVE_DONE' })
    expect(actor.getSnapshot().context.activity).toBe('idle')

    actor.send({ type: 'START_WALK', facing: 'left' })
    expect(actor.getSnapshot().context.activity).toBe('walk')
    expect(actor.getSnapshot().context.facing).toBe('left')

    actor.send({ type: 'START_JUMP', facing: 'right' })
    expect(actor.getSnapshot().context.activity).toBe('jump')

    actor.send({ type: 'PERCH_SIT', activity: 'sitLaptop', facing: 'right' })
    expect(actor.getSnapshot().context.activity).toBe('sitLaptop')

    // Never waves automatically a second time when gate pulses full again
    actor.send({ type: 'SET_MOTION_GATE', gate: 'full' })
    expect(actor.getSnapshot().context.activity).toBe('sitLaptop')
  })

  it('handles grab -> throw -> fallOnFloor -> getUpPush -> dustOff -> angry -> calm recovery', () => {
    const actor = createActor(companionDockMachine).start()
    actor.send({ type: 'SET_MOTION_GATE', gate: 'full' })
    actor.send({ type: 'WAVE_DONE' })

    actor.send({ type: 'GRAB' })
    expect(actor.getSnapshot().context.activity).toBe('grabbed')
    expect(actor.getSnapshot().context.dialog).toBe('closed')

    actor.send({ type: 'THROW', facing: 'left', angryLine: 'Watch the jacket!' })
    expect(actor.getSnapshot().context.activity).toBe('thrown')
    expect(actor.getSnapshot().context.throwCount).toBe(1)
    expect(actor.getSnapshot().context.bubble).toBe('Watch the jacket!')

    actor.send({ type: 'LAND', wasThrown: true, angryLine: 'Watch the jacket!' })
    expect(actor.getSnapshot().context.activity).toBe('fallOnFloor')
    expect(actor.getSnapshot().context.bubble).toBe('Watch the jacket!')

    actor.send({ type: 'GET_UP' })
    expect(actor.getSnapshot().context.activity).toBe('getUpPush')

    actor.send({ type: 'DUST_OFF', line: 'Alright, clean again.' })
    expect(actor.getSnapshot().context.activity).toBe('dustOff')
    expect(actor.getSnapshot().context.bubble).toBe('Alright, clean again.')

    actor.send({ type: 'SHOW_ANGRY', line: 'Watch the jacket!' })
    expect(actor.getSnapshot().context.activity).toBe('angry')

    actor.send({ type: 'CALM_DOWN' })
    expect(actor.getSnapshot().context.activity).toBe('idle')
    expect(actor.getSnapshot().context.bubble).toBeNull()
  })

  it('handles floor crouch arcs, daylight sunglasses arc, and night stretch beat', () => {
    const actor = createActor(companionDockMachine).start()
    actor.send({ type: 'SET_MOTION_GATE', gate: 'full' })
    actor.send({ type: 'WAVE_DONE' })

    actor.send({ type: 'CROUCH_DOWN', next: 'floorLaptop' })
    expect(actor.getSnapshot().context.activity).toBe('crouchToSit')
    actor.send({ type: 'FINISH_CROUCH' })
    expect(actor.getSnapshot().context.activity).toBe('floorLaptop')
    actor.send({ type: 'STAND_UP' })
    expect(actor.getSnapshot().context.activity).toBe('crouchToStand')
    actor.send({ type: 'CALM_DOWN' })

    actor.send({ type: 'PUT_ON_SHADES', line: 'Shades on.' })
    expect(actor.getSnapshot().context.activity).toBe('glassesOnTransition')
    actor.send({ type: 'SHADES_SETTLED' })
    expect(actor.getSnapshot().context.activity).toBe('coolGuide')
    actor.send({ type: 'TAKE_OFF_SHADES' })
    expect(actor.getSnapshot().context.activity).toBe('glassesOffTransition')
    actor.send({ type: 'CALM_DOWN' })

    actor.send({ type: 'STRETCH', line: 'Prime coding hours.' })
    expect(actor.getSnapshot().context.activity).toBe('yawnStretch')
  })

  it('gets up from the floor before a move he can only make standing', () => {
    const actor = createActor(companionDockMachine).start()
    actor.send({ type: 'SET_MOTION_GATE', gate: 'full' })
    actor.send({ type: 'WAVE_DONE' })
    for (const [event, activity] of [
      [{ type: 'STRETCH', line: 'Late one.' }, 'yawnStretch'],
      [{ type: 'PUT_ON_SHADES', line: 'Shades on.' }, 'glassesOnTransition'],
    ] as const) {
      actor.send({ type: 'CROUCH_DOWN', next: 'floorBook' })
      actor.send({ type: 'FINISH_CROUCH' })
      actor.send(event)
      expect(actor.getSnapshot().context.activity).toBe('crouchToStand')
      expect(actor.getSnapshot().context.bubble).toBeNull()
      actor.send({ type: 'CALM_DOWN' })
      expect(actor.getSnapshot().context.activity).toBe(activity)
      expect(actor.getSnapshot().context.bubble).toBe(event.line)
      actor.send({ type: 'CALM_DOWN' })
      expect(actor.getSnapshot().context.activity).toBe('idle')
    }
  })

  it('puts the shades on after landing on a card, not in the air', () => {
    const actor = createActor(companionDockMachine).start()
    actor.send({ type: 'SET_MOTION_GATE', gate: 'full' })
    actor.send({ type: 'START_JUMP', facing: 'right' })
    actor.send({ type: 'PERCH_SIT', activity: 'coolGuide' })
    expect(actor.getSnapshot().context.activity).toBe('glassesOnTransition')
    actor.send({ type: 'SHADES_SETTLED' })
    expect(actor.getSnapshot().context.activity).toBe('coolGuide')
  })

  it('forgets the move he got up for when something else happens on the way', () => {
    const actor = createActor(companionDockMachine).start()
    actor.send({ type: 'SET_MOTION_GATE', gate: 'full' })
    actor.send({ type: 'CROUCH_DOWN', next: 'floorBook' })
    actor.send({ type: 'FINISH_CROUCH' })
    actor.send({ type: 'STRETCH', line: 'Late one.' })
    actor.send({ type: 'GRAB' })
    actor.send({ type: 'CALM_DOWN' })
    actor.send({ type: 'CROUCH_DOWN', next: 'floorBook' })
    actor.send({ type: 'FINISH_CROUCH' })
    actor.send({ type: 'STAND_UP' })
    actor.send({ type: 'CALM_DOWN' })
    expect(actor.getSnapshot().context.activity).toBe('idle')
  })

  it('only changes what he holds when he is already sitting on the floor', () => {
    const actor = createActor(companionDockMachine).start()
    actor.send({ type: 'SET_MOTION_GATE', gate: 'full' })
    actor.send({ type: 'CROUCH_DOWN', next: 'floorLaptop' })
    actor.send({ type: 'FINISH_CROUCH' })
    actor.send({ type: 'CROUCH_DOWN', next: 'floorCoffee' })
    expect(actor.getSnapshot().context.activity).toBe('floorCoffee')
  })

  it('freezes immediately at calm idle and clears bubbles when motionGate switches to static', () => {
    const actor = createActor(companionDockMachine).start()
    actor.send({ type: 'SET_MOTION_GATE', gate: 'full' })
    actor.send({ type: 'THROW', facing: 'right', angryLine: 'Hey!' })
    expect(actor.getSnapshot().context.bubble).toBe('Hey!')

    actor.send({ type: 'SET_MOTION_GATE', gate: 'static' })
    expect(actor.getSnapshot().context.activity).toBe('idle')
    expect(actor.getSnapshot().context.bubble).toBeNull()

    actor.send({ type: 'START_WALK', facing: 'left' })
    expect(actor.getSnapshot().context.activity).toBe('idle')
  })

  it('manages tour branching, back navigation, close, and persisted hide/show', () => {
    const actor = createActor(companionDockMachine).start()
    actor.send({ type: 'OPEN' })
    expect(actor.getSnapshot().context.dialog).toBe('prompt')
    expect(actor.getSnapshot().context.activity).toBe('idle')

    actor.send({ type: 'SELECT_BRANCH', branch: 'hiring' })
    expect(actor.getSnapshot().context.dialog).toBe('branch')
    expect(actor.getSnapshot().context.selectedBranch).toBe('hiring')

    actor.send({ type: 'BACK' })
    expect(actor.getSnapshot().context.dialog).toBe('prompt')
    expect(actor.getSnapshot().context.selectedBranch).toBeNull()

    actor.send({ type: 'HIDE' })
    expect(actor.getSnapshot().context.hiddenByVisitor).toBe(true)
    expect(actor.getSnapshot().context.dialog).toBe('closed')

    actor.send({ type: 'SHOW' })
    expect(actor.getSnapshot().context.hiddenByVisitor).toBe(false)
  })
})

describe('physics, perch selection, and layout helpers', () => {
  it('maps activities to 12 sprite poses accurately', () => {
    expect(poseForActivity('walk', false)).toBe('walkA')
    expect(poseForActivity('walk', true)).toBe('walkB')
    expect(poseForActivity('wave', false)).toBe('wave')
    expect(poseForActivity('wave', true)).toBe('waveB')
    expect(poseForActivity('idle', true)).toBe('idleBlink')
    expect(poseForActivity('floorLaptop', false)).toBe('sitFloorLaptopA')
    expect(poseForActivity('floorLaptop', true)).toBe('sitFloorLaptopB')
    expect(poseForActivity('floorBook', true)).toBe('sitFloorBookB')
    expect(poseForActivity('dustOff', true)).toBe('dustOffB')
    expect(poseForActivity('crouchToSit', false)).toBe('crouchDown')
    expect(poseForActivity('jump', false)).toBe('jumpFall')
    expect(poseForActivity('thrown', true)).toBe('jumpFall')
    expect(poseForActivity('sitLaptop', false)).toBe('sitLaptop')
  })

  it('steps gravity, bounces off viewport walls, lands on floor and one-way card perches', () => {
    const bounds = { width: 1200, height: 800, spriteWidth: 108, spriteHeight: 144, floorY: 790 }
    const perches = [{ id: 'card-1', left: 300, right: 620, top: 420 }]

    // Gravity acceleration while airborne
    const falling = stepMascotPhysics(
      { x: 150, y: 300, vx: 0, vy: 0, grounded: false, perchId: null },
      0.04,
      bounds,
      perches,
    )
    expect(falling.vy).toBeCloseTo(MASCOT_GRAVITY * 0.04, 1)
    expect(falling.grounded).toBe(false)

    // Wall bounce near right edge
    const bounced = stepMascotPhysics(
      { x: 1180, y: 300, vx: 400, vy: 0, grounded: false, perchId: null },
      0.02,
      bounds,
      perches,
    )
    expect(bounced.vx).toBeLessThan(0)

    // One-way perch landing when falling down through top edge
    const perched = stepMascotPhysics(
      { x: 450, y: 418, vx: 100, vy: 250, grounded: false, perchId: null },
      0.03,
      bounds,
      perches,
    )
    expect(perched.grounded).toBe(true)
    expect(perched.perchId).toBe('card-1')
    expect(perched.y).toBe(420)

    // Ignores perch when rising upward or ignorePerches = true
    const passedThrough = stepMascotPhysics(
      { x: 450, y: 418, vx: 100, vy: 250, grounded: false, perchId: null },
      0.03,
      bounds,
      perches,
      true,
    )
    expect(passedThrough.perchId).toBeNull()
    expect(passedThrough.grounded).toBe(false)

    // Viewport floor landing
    const floored = stepMascotPhysics(
      { x: 180, y: 785, vx: 100, vy: 400, grounded: false, perchId: null },
      0.04,
      bounds,
      perches,
    )
    expect(floored.grounded).toBe(true)
    expect(floored.perchId).toBeNull()
    expect(floored.y).toBe(790)
  })

  it('picks valid perches cleanly', () => {
    const picked = selectBestPerch(
      [
        { id: 'too-narrow', left: 100, right: 180, top: 300 },
        { id: 'too-high', left: 200, right: 500, top: 90 },
        { id: 'valid-far', left: 800, right: 1120, top: 320 },
        { id: 'valid-near', left: 220, right: 540, top: 320 },
      ],
      350,
      1280,
      800,
    )
    expect(picked?.id).toBe('valid-near')
  })

  it('enforces dock visibility, focus overlap, route hints, and Payload mapping', () => {
    expect(shouldShowCompanionDock({ hiddenByVisitor: false, isPrint: false })).toBe(true)
    expect(shouldShowCompanionDock({ hiddenByVisitor: true, isPrint: false })).toBe(false)
    expect(shouldShowCompanionDock({ hiddenByVisitor: false, isPrint: true })).toBe(false)

    const dock = { left: 1100, top: 750, right: 1200, bottom: 850 }
    expect(rectsOverlap({ left: 1095, top: 760, right: 1110, bottom: 790 }, dock, 12)).toBe(true)
    expect(rectsOverlap({ left: 100, top: 100, right: 200, bottom: 140 }, dock, 12)).toBe(false)

    const hints = DEFAULT_COMPANION_TOUR.en.routeHints
    expect(resolveRouteHint('/en/work', hints)).toBe(hints.work)
    expect(resolveRouteHint('/ar/work/slug', hints)).toBe(hints.work)
    expect(resolveRouteHint('/ar/resume', hints)).toBe(hints.about)
    expect(resolveRouteHint('/en/services', hints)).toBe(hints.services)
    expect(resolveRouteHint('/en/contact', hints)).toBe(hints.contact)
    expect(resolveRouteHint('/en', hints)).toBeNull()

    const enCustom = mapCompanionTour(
      {
        greeting: { en: 'Custom EN hello', ar: 'أهلاً مخصص' },
        hiring: { chipLabel: { en: 'Recruiters', ar: 'للتوظيف' }, primaryHref: '/resume' },
        reactions: {
          throwAngry: { en: 'Easy!', ar: 'بالراحة!' },
          dustOff: { en: 'Clean now.', ar: 'نضيف خلاص.' },
          yawnNight: { en: 'Night coding.', ar: 'سهرة كود.' },
          shadesOn: { en: 'Sunny day.', ar: 'الشمس حلوة.' },
        },
      },
      'en',
    )
    expect(enCustom.greeting).toBe('Custom EN hello')
    expect(enCustom.branches.hiring.chipLabel).toBe('Recruiters')
    expect(enCustom.branches.hiring.primaryHref).toBe('/resume')
    expect(enCustom.reactions.throwAngry).toBe('Easy!')
    expect(enCustom.reactions.dustOff).toBe('Clean now.')
    expect(enCustom.reactions.yawnNight).toBe('Night coding.')
    expect(enCustom.reactions.shadesOn).toBe('Sunny day.')
    expect(enCustom.branches.client.chipLabel).toBe(STARTER_COMPANION_TOUR_DATA.client.chipLabel.en)

    const arFallback = mapCompanionTour(null, 'ar')
    expect(arFallback.greeting).toBe(STARTER_COMPANION_TOUR_DATA.greeting.ar)
    expect(arFallback.reactions.throwAngry).toBe(STARTER_COMPANION_TOUR_DATA.reactions.throwAngry.ar)
    expect(arFallback.reactions.yawnNight).toBe(STARTER_COMPANION_TOUR_DATA.reactions.yawnNight.ar)
    expect(arFallback.reactions.shadesOn).toBe(STARTER_COMPANION_TOUR_DATA.reactions.shadesOn.ar)
    expect(arFallback.branches.browsing.primaryHref).toBe('/about')
  })
})

describe('headroom-aware autonomous perching (batch 18)', () => {
  it('rejects a /work-style card ledge directly beneath a full-width filter bar', () => {
    const cardLedge = { id: 'work-card', left: 480, right: 860, top: 428 }
    const filterBar = { left: 140, right: 1300, top: 220, bottom: 380 }
    // Every candidate X keeps the head zone (428-116 .. 428-4) inside the bar.
    expect(chooseClearPerchX(cardLedge, 670, [filterBar])).toBeNull()
  })

  it('slides along a wide filter-bar ledge to clear an h1 on the left and picks a clear X', () => {
    const ledge = { id: 'filter-ledge', left: 140, right: 1300, top: 225 }
    const h1 = { left: 140, right: 260, top: 130, bottom: 185 }
    const x = chooseClearPerchX(ledge, 220, [h1])
    expect(x).not.toBeNull()
    const clearX = x ?? Number.NaN
    // Head (clearX ± 44, overlap margin 4) must sit fully right of the h1.
    expect(clearX).toBeGreaterThanOrEqual(308)
    const headRect = { left: clearX - 44, right: clearX + 44, top: 225 - 116, bottom: 225 - 4 }
    expect(rectsOverlap(headRect, h1, 4)).toBe(false)
  })

  it('stands beside the words on the ground, as near as he can', () => {
    const line = { left: 300, right: 900, top: 640, bottom: 670 }
    const high = { left: 0, right: 1400, top: 100, bottom: 200 }
    expect(chooseClearFloorX(1000, 720, [line, high], 1400)).toBe(1000)
    const x = chooseClearFloorX(800, 720, [line, high], 1400)!
    expect(x - 36).toBeGreaterThanOrEqual(900)
    expect(x).toBeLessThan(950)
    expect(chooseClearFloorX(350, 720, [line], 1400)!).toBeLessThanOrEqual(264)
    expect(chooseClearFloorX(5, 720, [], 1400)).toBe(84)
    expect(chooseClearFloorX(700, 720, [{ ...line, left: 0, right: 1400 }], 1400)).toBeNull()
  })

  it('returns null from selectBestPerch when every perch has obstructed headroom', () => {
    const wideBar = { left: 140, right: 1300, top: 220, bottom: 380 }
    const picked = selectBestPerch(
      [
        { id: 'card-a', left: 480, right: 860, top: 428 },
        { id: 'card-b', left: 60, right: 400, top: 430 },
      ],
      500,
      1440,
      900,
      [wideBar],
    )
    expect(picked).toBeNull()
  })

  it('preserves legacy center-distance perch choice when obstacles are omitted or empty', () => {
    const perches = [
      { id: 'valid-far', left: 800, right: 1120, top: 320 },
      { id: 'valid-near', left: 220, right: 540, top: 320 },
    ]
    expect(selectBestPerch(perches, 350, 1280, 800)?.id).toBe('valid-near')
    expect(selectBestPerch(perches, 350, 1280, 800, [])?.id).toBe('valid-near')
    expect(selectBestPerch(perches, 950, 1280, 800, [])?.id).toBe('valid-far')
    // No obstacles: clamps to the ledge and returns the (clamped) preferred X.
    expect(chooseClearPerchX(perches[0], 2_000, [])).toBe(1_120 - 54)
  })
})

describe('60fps companion motion & secondary physics (companion-motion)', () => {
  it('recovers squash-and-stretch springs smoothly toward (1, 1)', () => {
    const sq = createSquashSpring()
    impulseSquash(sq, 1.2, 0.82)
    expect(sq.sx).toBeCloseTo(1.2, 2)
    for (let i = 0; i < 60; i++) stepSquashSpring(sq, 1 / 60)
    expect(sq.sx).toBeCloseTo(1, 2)
    expect(sq.sy).toBeCloseTo(1, 2)
  })

  it('drives collar-pivot damped pendulum when dragged and settles when still', () => {
    const pend = createPendulum()
    stepCollarPendulum(pend, 3000, 1 / 60)
    expect(pend.omega).toBeLessThan(0)
    for (let i = 0; i < 180; i++) stepCollarPendulum(pend, 0, 1 / 60)
    expect(Math.abs(pend.angle)).toBeLessThan(0.6)
  })

  it('eases walk velocity, computes distance-locked gait cross-fade, shadow, idle & particles', () => {
    const vStart = stepWalkVelocity(0, 200, 148, 1 / 60)
    expect(vStart).toBeGreaterThan(0)
    expect(vStart).toBeLessThan(148)
    const vBrake = stepWalkVelocity(148, 4, 148, 1 / 60)
    expect(vBrake).toBeLessThan(148)

    const g0 = computeWalkGait(0, 4)
    const gMid = computeWalkGait(Math.PI / 2, 4)
    expect(g0.bobY).toBeCloseTo(0, 2)
    expect(gMid.bobY).toBeLessThan(-4)

    const shadowGround = computeContactShadow(0)
    const shadowAir = computeContactShadow(280)
    expect(shadowAir.scaleX).toBeLessThan(shadowGround.scaleX)
    expect(shadowAir.opacity).toBeLessThan(shadowGround.opacity)

    const idleHover = computeAliveIdle(1.0, 40, -10, true, false)
    const idleStill = computeAliveIdle(1.0, 40, -10, false, false)
    expect(idleHover.ty).toBeLessThan(idleStill.ty)

    const dust = { id: 1, kind: 'dust' as const, x: 100, y: 100, vx: 40, vy: -20, size: 6, age: 0, life: 0.4 }
    expect(stepMascotParticle(dust, 0.1)).toBe(true)
    expect(dust.x).toBeGreaterThan(100)
    expect(stepMascotParticle(dust, 0.5)).toBe(false)
  })
})

describe('big-figure step-away (decisions §3)', () => {
  it('steps away while any big painted figure is in view, and returns once none is', () => {
    const visibility = new Map<string, boolean>()
    expect(isBigFigureInView(visibility)).toBe(false)
    visibility.set('hero', true)
    visibility.set('board', false)
    expect(isBigFigureInView(visibility)).toBe(true)
    visibility.set('hero', false)
    expect(isBigFigureInView(visibility)).toBe(false)
  })

  it('steps away while the fixed studio stage reports its figure, even with no in-flow figure', () => {
    expect(isBigFigureInView(new Map(), true)).toBe(true)
    expect(isBigFigureInView(new Map(), false)).toBe(false)
  })
})
