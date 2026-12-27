'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createActor } from 'xstate'
import {
  ArrowRight,
  BookOpen,
  ChevronLeft,
  Coffee,
  Compass,
  Dices,
  EyeOff,
  Laptop,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'

import { Link, usePathname, useRouter } from '@/i18n/navigation'
import {
  ACT_IDS,
  ACT_MEMORY,
  REST_OF_ACT,
  actFits,
  actLife,
  getAct,
  nextMove,
  pickAct,
  placesOf,
  sampleActFrame,
  subscribeCompanionAsk,
  type ActId,
  type ActScene,
  type ActStance,
  type Footing,
  type Move,
} from '@/lib/companion-acts'
import {
  BIG_FIGURE_SELECTOR,
  HIGHEST_PERCH,
  STUDIO_STAGE_SELECTOR,
  MASCOT_GRAVITY,
  MASCOT_POSES,
  MASCOT_WALK_CYCLE,
  chooseClearFloorX,
  chooseClearPerchX,
  companionDockMachine,
  isBigFigureInView,
  poseForActivity,
  readCompanionCalled,
  readCompanionHidden,
  rectsOverlap,
  resolveRouteHint,
  restStance,
  selectBestPerch,
  shouldShowCompanionDock,
  sitWith,
  stepMascotPhysics,
  subscribeCompanionHidden,
  writeCompanionHidden,
  type CompanionDockContext,
  type FloorActivity,
  type MascotActivity,
  type MascotBody,
  type MascotFacing,
  type MascotPoseId,
  type PerchSurface,
  syncPerchesToScroll,
} from '@/lib/companion-dock'
import {
  answerTouch,
  findTouchTarget,
  flyPlane,
  followPerch,
  scanPerchObstacles,
  scanVisiblePerches,
  stationInView,
  type TouchTarget,
} from '@/lib/companion-stage'
import {
  COMPANION_OUT_ATTR,
  COMPANION_ROOMY_WIDTH,
  coversPageContent,
} from '@/lib/companion-words'
import {
  computeAliveIdle,
  computeContactShadow,
  computePaintedActionTransform,
  computeRestMicroLife,
  computeWalkGait,
  createPendulum,
  createSquashSpring,
  impulseSquash,
  stepCollarPendulum,
  stepMascotParticle,
  stepSquashSpring,
  stepWalkVelocity,
  type MascotParticle,
  type PaintedActionKind,
} from '@/lib/companion-motion'
import {
  DEFAULT_COMPANION_TOUR,
  type PublicCompanionTour,
  type TourBranchId,
} from '@/lib/companion-tour-defaults'
import {
  computeWarpInputsFromMotion,
  createClothSway,
  stepClothSway,
} from '@/lib/companion-warp'
import {
  ACTION_SEQUENCES,
  sampleOnTwosFrame,
  selectFallRecoverFrameIndex,
  selectJumpFrameIndex,
  selectWaveFrameIndex,
  type ActionSequenceId,
} from '@/lib/companion-sequences'
import { motionEnvironment, resolveStoryGate } from '@/lib/motion-gating'
import { MAX_FAQ_QUERY } from '@/lib/faq-search'
import {
  armSoundOnFirstGesture,
  playCue,
  playVoiceLine,
  readSoundOn,
  type SoundCue,
  subscribeSoundOn,
  suspendSound,
  unlockSound,
  writeSoundOn,
} from '@/lib/sound'
import { voiceLineFor } from '@/lib/companion-voice'
import MascotWarpCanvas, { isActReady, loadActFrames, type MascotWarpCanvasHandle } from './MascotWarpCanvas'

type CompanionDockProps = {
  tour: PublicCompanionTour
}

type DockActor = ReturnType<typeof createActor<typeof companionDockMachine>>

const INITIAL_CONTEXT: CompanionDockContext = {
  activity: 'idle',
  act: null,
  pendingFloorActivity: null,
  facing: 'right',
  dialog: 'closed',
  selectedBranch: null,
  bubble: null,
  hasWaved: false,
  afterStand: null,
  motionGate: 'static',
  hiddenByVisitor: false,
  throwCount: 0,
}

const BRANCH_ORDER: readonly TourBranchId[] = ['hiring', 'client', 'browsing']
const EXTRA_POSES: readonly Exclude<MascotPoseId, 'idle'>[] = [
  'idleBlink',
  'wave',
  'waveB',
  'walkA',
  'walkB',
  'walkC',
  'crouchDown',
  'sitFloorLaptopA',
  'sitFloorLaptopB',
  'sitFloorCoffee',
  'sitFloorBookA',
  'sitFloorBookB',
  'sitLaptop',
  'sitCoffee',
  'sitBook',
  'glassesReach',
  'coolGuide',
  'grabbed',
  'jumpFall',
  'fallOnFloor',
  'getUpPush',
  'dustOff',
  'dustOffB',
  'angry',
  'yawnStretch',
]

const DESKTOP_W = 128
const DESKTOP_H = 171
/** Standing (0.9625) vs seated (0.705) anchor gap at desktop size, in px. */
const SIT_TO_STAND_ANCHOR_PX = DESKTOP_H * (0.9625 - 0.705)
const FIXED_DT = 1 / 60
/** Matches `.mascot-particle` size in globals.css; particles scale from it. */
const PARTICLE_BASE_PX = 16
const STRIDE_PX = 82
const MAX_PARTICLES = 16
/** How often a focused control is checked against him while it stays focused. */
const FOCUS_RECHECK_MS = 400
/** How long the page must rest before his spot is checked for words again. */
const WORDS_SETTLE_MS = 220
/** While he is out on a narrow window he may walk onto a line of text. */
const WORDS_RECHECK_MS = 700
const PARTICLE_SLOTS = Array.from({ length: MAX_PARTICLES }, (_, i) => i)

// 007b batch 17 acting beats: true snappy on-twos film pacing across every
// painted arc, holding only on intentional acting beats, and every duration
// below is shared 1:1 with the physical acting curves in
// `computePaintedActionTransform`, so the 60fps motion and the painted frames
// land on the same beats. Batch 22 retimes the sit / stand / perch / get-up
// arcs to natural human weight-transfer pacing with fully continuous
// smoothstep easing — zero pops, zero snaps.
/** Pre-launch anticipation coil (jump00, jump01) before jumping onto a perch. */
const ANTICIPATION_SEC = 0.2
/** Painted land-squat hold (jump05, jump05b) after a floor jump touchdown. */
const LAND_HOLD_SEC = 0.26
/** Painted perch-settle run (the whole sitCard sequence) after landing on a card. */
const PERCH_SETTLE_SEC = 0.55
/** Every sitCard frame gets an equal share of the settle. */
const PERCH_SETTLE_FPS = ACTION_SEQUENCES.sitCard.frameUrls.length / PERCH_SETTLE_SEC
/** From this frame on he is seated: his feet hang below the card's edge. */
const SEATED_FROM = ACTION_SEQUENCES.sitCard.frameUrls.indexOf('/studio/mascot/sitCard02b.webp')
/** State-machine timeout for crouchToSit / crouchToStand. */
const SIT_TRANSITION_MS = 560
/** Every sitFloor frame gets an equal share of the move. */
const SIT_TRANSITION_FPS = (ACTION_SEQUENCES.sitFloor.frameUrls.length * 1000) / SIT_TRANSITION_MS
/** fall01..02 impact bounce + heavy exhale (aligns with fallOnFloor curve). */
const FALL_ON_FLOOR_MS = 760
/** fall03→03b→04→04b kneel coil + effortful rise (aligns with getUpPush curve, 160 ms per frame). */
const GET_UP_PUSH_MS = 640
/** fall05..07 exhale + sleeve/trouser brushes (aligns with dustOff curve). */
const DUST_OFF_MS = 1_360
/** fall08 annoyed side-eye glare (aligns with angry curve). */
const ANGRY_MS = 1_150
/** The arm up, 12 wrist beats at 9 fps (three full swings), and the arm down. */
const WAVE_MS = 1_733

/**
 * 007b on-twos: which painted action sequence each activity belongs to. The
 * dock asks the warp canvas to lazily fetch that sequence's frames the first
 * time the activity actually plays in living mode — no upfront fetches for
 * actions that never run, and nothing at all on mobile / reduced-motion /
 * save-data (`!livingDesktop` keeps this map untouched).
 */
const ACTIVITY_SEQUENCE: Partial<Record<MascotActivity, ActionSequenceId>> = {
  walk: 'walk',
  jump: 'jump',
  wave: 'wave',
  // Batch 12: a throw is a startled flight, not a happy jump — preload the
  // fall01..08 recovery so the crash arc is painted the instant it starts.
  thrown: 'fallRecover',
  fallOnFloor: 'fallRecover',
  getUpPush: 'fallRecover',
  dustOff: 'fallRecover',
  angry: 'fallRecover',
  crouchToSit: 'sitFloor',
  crouchToStand: 'sitFloor',
  floorLaptop: 'sitFloor',
  floorCoffee: 'sitFloor',
  floorBook: 'sitFloor',
  sitLaptop: 'sitCard',
  sitCoffee: 'sitCard',
  sitBook: 'sitCard',
}

/** Layout viewport width without the vertical scrollbar. */
function viewportWidth(): number {
  if (typeof document === 'undefined') return 0
  return document.documentElement.clientWidth || window.innerWidth
}

function findSurfaceBelow(
  x: number,
  y: number,
  floorY: number,
  perches: readonly PerchSurface[],
): number {
  let best = floorY
  for (const p of perches) {
    if (x >= p.left + 18 && x <= p.right - 18 && p.top >= y - 6 && p.top < best) {
      best = p.top
    }
  }
  return best
}

/**
 * The fixed studio stage's figure: shown when the runtime says 'on', and also
 * while a page with a studio (`[data-studio-day]`) has not started its stage
 * yet — it loads after idle, and until then nothing reports the big figure.
 */
function stageFigureShownNow(): boolean {
  const flag = document.documentElement.dataset.studioFigure
  if (flag === 'on') return true
  return flag === undefined && document.querySelector('[data-studio-day]') !== null
}

/** One-off layout read for the first render, so the dock never flashes in over the hero. */
function bigFigureVisibleNow(): boolean {
  if (typeof document === 'undefined') return false
  if (stageFigureShownNow()) return true
  return Array.from(document.querySelectorAll<HTMLElement>(BIG_FIGURE_SELECTOR)).some((el) => {
    if (el.closest(STUDIO_STAGE_SELECTOR)) return false
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.bottom > 0 && r.top < window.innerHeight
  })
}

/** Horizontal room kept free for the corner show/hide toggle, in px. */
const CORNER_TOGGLE_CLEARANCE = 56
/** How long the big figure must stay gone before the small one returns, in ms. */
const BIG_FIGURE_RETURN_DELAY_MS = 900

/** 008: the sound for an activity change, if any (pure; tested via the dock e2e). */
function activitySoundCue(prev: MascotActivity, next: MascotActivity): SoundCue | null {
  if (next === 'thrown') return 'whoosh'
  if (next === 'fallOnFloor') return 'thud'
  if (next === 'dustOff') return 'brush'
  if (prev === 'jump') return 'land'
  if (next === 'floorCoffee' || next === 'sitCoffee') return 'clink'
  if (next === 'floorBook' || next === 'sitBook') return 'page'
  if (next === 'floorLaptop' || next === 'sitLaptop') return 'keys'
  return null
}

export default function CompanionDock({ tour }: CompanionDockProps) {
  const t = useTranslations('companion')
  const locale = useLocale()
  const pathname = usePathname()
  const router = useRouter()
  const [askQuery, setAskQuery] = useState('')
  // 008: sound effects, off unless the visitor turned them on (persisted).
  const soundOn = useSyncExternalStore(subscribeSoundOn, readSoundOn, () => false)

  const [actor, setActor] = useState<DockActor | null>(null)
  const [context, setContext] = useState<CompanionDockContext>(INITIAL_CONTEXT)
  const [loadedPoses, setLoadedPoses] = useState<Partial<Record<MascotPoseId, boolean>>>({})
  /** 007b: Canvas2D unavailable -> seamless `<img>` stack fallback. */
  const [warpFallback, setWarpFallback] = useState(false)
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 640,
  )
  const [isNight, setIsNight] = useState(
    () => typeof document !== 'undefined' && document.documentElement.dataset.appearance === 'night',
  )
  const [isPrint, setIsPrint] = useState(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('print').matches,
  )
  const [focusAvoid, setFocusAvoid] = useState(false)
  const [dialogAnchor, setDialogAnchor] = useState<{ left: number; bottom: number } | null>(null)
  const [menuPos, setMenuPos] = useState<{ left: number; top: number } | null>(null)
  /** The visitor asked for him with the corner button: nothing sends him away then. */
  const [called, setCalled] = useState(readCompanionCalled)
  /** True while the big painted Adham (005/006) is on screen: the small one steps away. */
  const [bigFigure, setBigFigure] = useState(bigFigureVisibleNow)
  const awayForBigFigure = bigFigure && !called
  /** True while he would stand on the page's words (narrow windows, companion-words.ts). */
  const [aside, setAside] = useState(false)
  const away = awayForBigFigure || (aside && !called)

  const actorElRef = useRef<HTMLDivElement>(null)
  const spriteBoxRef = useRef<HTMLSpanElement>(null)
  const shadowElRef = useRef<HTMLDivElement>(null)
  const cornerDockRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const poseImgRefs = useRef<Partial<Record<MascotPoseId, HTMLImageElement | null>>>({})
  const particleElsRef = useRef<Array<HTMLSpanElement | null>>([])

  const wasOpenRef = useRef(false)
  const prevPathnameRef = useRef(pathname)
  const prevAppearanceRef = useRef(isNight)
  const loadedPosesRef = useRef<Partial<Record<MascotPoseId, boolean>>>({})
  const perchesRef = useRef<PerchSurface[]>([])
  const pathnameRef = useRef(pathname)
  const isNightRef = useRef(isNight)
  const tourRef = useRef(tour)
  const localeRef = useRef(locale)
  const lineOfRef = useRef<(key: string) => string>(() => '')
  /** What he has just done, and what he will do next in each posture (its frames are on their way). */
  const recentActsRef = useRef<ActId[]>([])
  const plannedRef = useRef<Partial<Record<ActStance, ActId>>>({})
  const movesRef = useRef<Move[]>([])
  const stayRef = useRef<{ footing: Footing; done: number }>({ footing: 'ground', done: 0 })

  // Physics & sub-frame animation refs (zero React re-renders inside 60fps loop!)
  const bodyRef = useRef<MascotBody>({
    x: 120,
    y: 720,
    vx: 0,
    vy: 0,
    grounded: true,
    perchId: null,
  })
  const squashRef = useRef(createSquashSpring())
  const pendulumRef = useRef(createPendulum())
  const walkPhaseRef = useRef(0)
  const prevWalkSlotRef = useRef(-1)
  const walkTargetRef = useRef<{ x: number; perchTarget: PerchSurface | null; then?: () => void } | null>(null)
  const crouchTimerRef = useRef<{ remaining: number; cx: number; perchTarget: PerchSurface } | null>(
    null,
  )
  const wasThrownRef = useRef(false)
  const hoverRef = useRef(false)
  const cursorRef = useRef<{ x: number; y: number; active: boolean }>({ x: 0, y: 0, active: false })
  const particlesRef = useRef<MascotParticle[]>([])
  const particleSeqRef = useRef(0)
  const steamCdRef = useRef(0)
  const dustOffCdRef = useRef(0)
  const blinkRef = useRef<{ nextAt: number; until: number }>({ nextAt: 2.6, until: 0 })
  const subFrameRef = useRef<{ nextAt: number; alt: boolean }>({ nextAt: 0.25, alt: false })
  const dragRef = useRef<{
    pointerId: number
    startX: number
    startY: number
    offsetX: number
    offsetY: number
    dragging: boolean
    prevVx: number
    samples: Array<{ x: number; y: number; t: number }>
  } | null>(null)

  // 007b living warp state (refs only — zero re-renders in the rAF loop)
  const warpCanvasRef = useRef<MascotWarpCanvasHandle | null>(null)
  const useWarpRef = useRef(false)
  const clothSwayRef = useRef(createClothSway())
  const laggedOmegaRef = useRef(0)
  const warpTimeRef = useRef(0)

  // 007b batch 11 on-twos action playback clocks (rAF-only refs, zero React
  // re-renders): per-activity start time for the one-shot acting sequences,
  // plus the two short landing holds that bridge physics into a painted frame.
  /** Loop-driven end of the current timed activity (see the timed effect). */
  const activityEndRef = useRef<{ act: string; ms: number; fire: () => void } | null>(null)
  const activityClockRef = useRef<{ act: string; startedAt: number }>({
    act: 'idle',
    startedAt: 0,
  })
  const landHoldUntilRef = useRef(0)
  const perchSettleUntilRef = useRef(0)
  /** The card he is hopping down from: he must not come back down onto it. */
  const leavingPerchRef = useRef<string | null>(null)
  /** Getting to his feet on a card: the sit-down backwards, then what he rose for. */
  const perchRiseRef = useRef<{ until: number; then: () => void } | null>(null)
  // The loop clock outlives the rAF effect: the effect restarts when
  // `livingDesktop` flips (resize across 640 px, print preview, OS motion
  // setting), and the holds above are stored against this clock. A clock that
  // restarted at 0 would leave them hours "in the future" (review 2026-12-23).
  const loopClockRef = useRef(0)
  // Mirrors `awayForBigFigure` for the loop: while the big painted figure is
  // on screen the mini is invisible, so it neither draws nor acts nor fetches.
  const awayRef = useRef(false)

  const getReaction = useCallback(
    (key: 'throwAngry' | 'dustOff' | 'yawnNight' | 'shadesOn') => {
      const loc = localeRef.current === 'ar' ? 'ar' : 'en'
      return tourRef.current.reactions?.[key] || DEFAULT_COMPANION_TOUR[loc].reactions[key]
    },
    [],
  )

  useEffect(() => {
    loadedPosesRef.current = loadedPoses
  }, [loadedPoses])

  useEffect(() => {
    pathnameRef.current = pathname
    isNightRef.current = isNight
    tourRef.current = tour
    localeRef.current = locale
    lineOfRef.current = (key) => t(`lines.${key}` as 'lines.tea')
  }, [pathname, isNight, tour, locale, t])

  const markPoseLoaded = useCallback((id: MascotPoseId) => {
    setLoadedPoses((prev) => (prev[id] ? prev : { ...prev, [id]: true }))
  }, [])

  const handleWarpContextUnavailable = useCallback(() => setWarpFallback(true), [])

  const emitParticle = useCallback(
    (
      kind: 'dust' | 'steam',
      x: number,
      y: number,
      vx: number,
      vy: number,
      size: number,
      life: number,
    ) => {
      if (particlesRef.current.length >= MAX_PARTICLES) {
        particlesRef.current.shift()
      }
      particleSeqRef.current += 1
      particlesRef.current.push({
        id: particleSeqRef.current,
        kind,
        x,
        y,
        vx,
        vy,
        size,
        age: 0,
        life,
      })
    },
    [],
  )

  const emitDustBurst = useCallback(
    (x: number, y: number, count: number, spread = 100) => {
      for (let i = 0; i < count; i++) {
        const side = i % 2 === 0 ? -1 : 1
        const vx = side * (22 + Math.random() * spread)
        const vy = -(18 + Math.random() * 48)
        emitParticle(
          'dust',
          x + side * (5 + Math.random() * 10),
          y - 3,
          vx,
          vy,
          8 + Math.random() * 5,
          0.4 + Math.random() * 0.24,
        )
      }
    },
    [emitParticle],
  )

  const paintSpriteDomImpl = useCallback(
    (
      poseId: MascotPoseId,
      facing: MascotFacing,
      activity: MascotActivity,
      sx: number,
      sy: number,
      ty: number,
      rotDeg: number,
      /** 007b on-twos painted action frame; the canvas falls back to `poseId`
       *  until this frame is fully decoded. */
      overrideSrc?: string,
      /** Batch 12: draw the painted frame whole (no strip warp) — painted
       *  acting frames carry their own anatomy, so slicing them with the
       *  fallback pose's landmarks glitches a line across the drawing. */
      fullFrame = false,
      /** Batch 13: horizontal follow-through/shudder offset from
       *  `computePaintedActionTransform` (impact shudder, brush strokes). */
      tx = 0,
    ) => {
      const box = spriteBoxRef.current
      if (!box) return
      const flipX =
        facing === 'left' &&
        (activity === 'walk' || activity === 'jump' || activity === 'thrown' || activity === 'act')
          ? -1
          : 1
      // The pivot must change in the same frame as the pose (the CSS rule
      // keyed on data-companion-activity lands a React commit later: grabbing
      // him popped ~10 px).
      const origin =
        activity === 'grabbed'
          ? '50% 14%'
          : MASCOT_POSES[poseId].sitting
            ? '50% 67.5%'
            : '50% 96%'
      if (box.style.transformOrigin !== origin) box.style.transformOrigin = origin
      box.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotate(${rotDeg.toFixed(2)}deg) scale(${(flipX * sx).toFixed(3)}, ${sy.toFixed(3)})`

      const b = bodyRef.current
      const meta = MASCOT_POSES[poseId]
      const anchorPx = DESKTOP_H * meta.anchorRatio
      const el = actorElRef.current
      if (el) {
        const leftPx = b.x - DESKTOP_W / 2
        const topPx = b.y - anchorPx
        el.style.transform = `translate3d(${leftPx.toFixed(1)}px, ${topPx.toFixed(1)}px, 0)`
        const nextEdge = b.x < 145 ? 'left' : b.x > viewportWidth() - 145 ? 'right' : 'center'
        if (el.dataset.bubbleEdge !== nextEdge) el.dataset.bubbleEdge = nextEdge
      }

      const shadow = shadowElRef.current
      if (shadow) {
        const floorY = window.innerHeight - 10
        const surfaceY = findSurfaceBelow(b.x, b.y, floorY, perchesRef.current)
        const sample = computeContactShadow(surfaceY - b.y)
        const wider =
          poseId === 'fallOnFloor' ||
          poseId === 'getUpPush' ||
          poseId.startsWith('sitFloor')
            ? 1.18
            : 1
        shadow.style.transform = `translate3d(${(b.x - 44).toFixed(1)}px, ${(surfaceY - 8).toFixed(1)}px, 0) scale(${(sample.scaleX * wider).toFixed(3)}, ${sample.scaleY.toFixed(3)})`
        shadow.style.opacity = `${(activity === 'grabbed' ? sample.opacity * 0.85 : sample.opacity).toFixed(3)}`
      }

      // 007b living warp: breathing, cursor head tilt, walk lean, cloth sway and
      // the collar-pendulum trail are drawn inside the canvas. flipX stays in
      // the CSS transform above (identical to the `<img>` fallback) — the
      // canvas never mirrors on its own, so there is exactly one flip.
      if (useWarpRef.current) {
        const cur = cursorRef.current
        // Horizontal inputs are converted to sprite space: the
        // `.mascot-sprite-box` CSS above mirrors the canvas when flipX === -1.
        const warpInputs = computeWarpInputsFromMotion({
          timeSec: warpTimeRef.current,
          vx: b.vx * flipX,
          cursorDx: cur.active ? cur.x - b.x : 0,
          cursorDy: cur.active ? cur.y - (b.y - 84) : 0,
          laggedOmegaDegSec: laggedOmegaRef.current * flipX,
          clothSwayPx: clothSwayRef.current.x * flipX,
          isSitting:
            meta.sitting ||
            poseId.startsWith('sitFloor') ||
            activity === 'fallOnFloor' ||
            activity === 'getUpPush',
          isAirborne: !b.grounded,
          enableBreathing: true,
        })
        warpCanvasRef.current?.draw(poseId, warpInputs, facing, activity, overrideSrc, fullFrame)
      }
    },
    [],
  )
  // Smooth motion: while the loop steps physics, sprite paints are collected
  // and only the last one is drawn, once per screen frame (never 0 or 2 per frame).
  const batchingPaintRef = useRef(false)
  const pendingPaintRef = useRef<Parameters<typeof paintSpriteDomImpl> | null>(null)
  const renderSpriteDom = useCallback(
    (...args: Parameters<typeof paintSpriteDomImpl>) => {
      if (batchingPaintRef.current) {
        pendingPaintRef.current = args
        return
      }
      paintSpriteDomImpl(...args)
    },
    [paintSpriteDomImpl],
  )

  const setActivePoseDirect = useCallback((targetId: MascotPoseId) => {
    const loaded = loadedPosesRef.current
    const safeId: MascotPoseId = targetId === 'idle' || loaded[targetId] ? targetId : 'idle'
    const idleImg = poseImgRefs.current.idle
    if (idleImg) idleImg.style.opacity = safeId === 'idle' ? '1' : '0'
    for (const id of EXTRA_POSES) {
      const img = poseImgRefs.current[id]
      if (img) img.style.opacity = id === safeId ? '1' : '0'
    }
  }, [])

  const placeAtDefaultCorner = useCallback((keepX = false) => {
    if (typeof window === 'undefined') return
    perchesRef.current = scanVisiblePerches()
    const isRtl = document.documentElement.dir === 'rtl'
    const vw = viewportWidth()
    const prevX = bodyRef.current.x
    bodyRef.current = {
      // Clear of the free corner toggle (2.75rem button + 0.5rem gap ≈ 56px).
      // On a page change he stays where he was, set down on the floor (no
      // teleport); first mount and show/hide still use the corner.
      x:
        keepX && Number.isFinite(prevX) && prevX > 0
          ? Math.min(Math.max(62, prevX), vw - 62)
          : isRtl
            ? 92 + CORNER_TOGGLE_CLEARANCE
            : Math.max(92, vw - 92 - CORNER_TOGGLE_CLEARANCE),
      y: Math.max(DESKTOP_H + 20, window.innerHeight - 10),
      vx: 0,
      vy: 0,
      grounded: true,
      perchId: null,
    }
    walkTargetRef.current = null
    crouchTimerRef.current = null
    // Batch 12: a teleport to the corner invalidates any painted land/perch
    // hold still on the clock — otherwise a stale jump05/sitCard frame keeps
    // playing over the new idle position.
    landHoldUntilRef.current = 0
    perchSettleUntilRef.current = 0
    perchRiseRef.current = null
    walkPhaseRef.current = 0
    prevWalkSlotRef.current = -1
    pendulumRef.current = createPendulum()
    squashRef.current = createSquashSpring()
    renderSpriteDom('idle', 'right', 'idle', 1, 1, 0, 0)
  }, [renderSpriteDom])

  // Start fresh XState actor per mount (safe under React 19 Strict Mode)
  useEffect(() => {
    const nextActor = createActor(companionDockMachine)
    const sub = nextActor.subscribe((snapshot) => setContext(snapshot.context))
    nextActor.start()
    if (readCompanionHidden()) {
      nextActor.send({ type: 'HIDE' })
    }
    // Seed the real motion gate before the first render: starting from
    // 'static' painted the still corner figure for a frame, then swapped to
    // the living canvas (a visible flash on every page load).
    nextActor.send({ type: 'SET_MOTION_GATE', gate: resolveStoryGate(motionEnvironment().read()) })
    const fid = window.requestAnimationFrame(() => setActor(nextActor))
    return () => {
      window.cancelAnimationFrame(fid)
      sub.unsubscribe()
      nextActor.stop()
    }
  }, [])

  // First placement before the browser paints the freshly mounted figure, so
  // he never flashes at the viewport origin for a frame.
  useLayoutEffect(() => {
    if (actor) placeAtDefaultCorner()
  }, [actor, placeAtDefaultCorner])

  // Subscribe to motionEnvironment & persisted hide/restore
  useEffect(() => {
    if (!actor) return
    const env = motionEnvironment()
    return env.subscribe((_gate, input) => {
      // Story gate (reduced motion / save-data only): the header's snow switch
      // pauses decoration and must never send Adham to the still corner.
      actor.send({ type: 'SET_MOTION_GATE', gate: resolveStoryGate(input) })
    })
  }, [actor])

  useEffect(() => {
    if (!actor) return
    return subscribeCompanionHidden((hidden) => {
      setCalled(!hidden)
      actor.send({ type: hidden ? 'HIDE' : 'SHOW' })
      if (!hidden) {
        window.requestAnimationFrame(() => placeAtDefaultCorner())
      }
    })
  }, [actor, placeAtDefaultCorner])

  // Viewport resize, appearance change reactions, print media & passive pointer tracking
  useEffect(() => {
    const onResize = () => {
      const mobile = window.innerWidth < 640
      setIsMobile(mobile)
      perchesRef.current = scanVisiblePerches()
      if (!mobile) {
        const b = bodyRef.current
        b.x = Math.min(Math.max(62, b.x), viewportWidth() - 62)
        b.y = Math.min(Math.max(DESKTOP_H, b.y), window.innerHeight - 10)
        if (!b.perchId) b.y = window.innerHeight - 10
      }
    }
    const onAppearance = () => {
      const night = document.documentElement.dataset.appearance === 'night'
      setIsNight(night)
      if (actor && night !== prevAppearanceRef.current) {
        prevAppearanceRef.current = night
        const snap = actor.getSnapshot().context
        if (snap.motionGate === 'full' && !snap.hiddenByVisitor && snap.dialog === 'closed' && bodyRef.current.grounded && !bodyRef.current.perchId) {
          if (night) {
            actor.send({ type: 'STRETCH', line: getReaction('yawnNight') })
          } else {
            actor.send({ type: 'PUT_ON_SHADES', line: getReaction('shadesOn') })
          }
        }
      }
    }
    const onGlobalPointerMove = (event: PointerEvent) => {
      cursorRef.current.x = event.clientX
      cursorRef.current.y = event.clientY
      cursorRef.current.active = true
    }
    const onGlobalPointerLeave = () => {
      cursorRef.current.active = false
    }

    document.addEventListener('appearancechange', onAppearance)
    window.addEventListener('resize', onResize, { passive: true })
    window.addEventListener('pointermove', onGlobalPointerMove, { passive: true })
    document.addEventListener('pointerleave', onGlobalPointerLeave)

    const mql = typeof window.matchMedia === 'function' ? window.matchMedia('print') : null
    const onPrint = () => setIsPrint(Boolean(mql?.matches))
    mql?.addEventListener('change', onPrint)

    return () => {
      document.removeEventListener('appearancechange', onAppearance)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('pointermove', onGlobalPointerMove)
      document.removeEventListener('pointerleave', onGlobalPointerLeave)
      mql?.removeEventListener('change', onPrint)
    }
  }, [actor, getReaction])

  // Return politely to floor & close menus only when navigating between routes
  useEffect(() => {
    if (!actor || prevPathnameRef.current === pathname) return
    prevPathnameRef.current = pathname
    setMenuPos(null)
    // The tour is NOT closed here: with view transitions this effect can run
    // after the visitor already opened the tour on the new page. Navigation
    // closes it at its start instead (see the link/popstate effect below).
    actor.send({ type: 'CALM_DOWN' })
    const fid = window.requestAnimationFrame(() => placeAtDefaultCorner(true))
    return () => window.cancelAnimationFrame(fid)
  }, [pathname, actor, placeAtDefaultCorner])

  const { activity, dialog, selectedBranch, bubble, motionGate, hiddenByVisitor } = context
  const act = activity === 'act' ? context.act : null
  const activePose = poseForActivity(activity, false, act)
  const livingDesktop = !isMobile && motionGate === 'full' && !hiddenByVisitor && !isPrint
  /** Living desktop + healthy Canvas2D -> render the warp canvas instead of `<img>`s. */
  const useWarpCanvas = livingDesktop && !warpFallback

  // Keep the gate readable inside the 60fps loop without any per-frame re-render.
  useEffect(() => {
    useWarpRef.current = useWarpCanvas
  }, [useWarpCanvas])

  // 007b on-twos: prefetch an action's painted frames the first time that
  // action plays in living warp mode. Runs on activity changes only — zero
  // work inside the rAF loop, and a no-op until sequences gain frame URLs.
  useEffect(() => {
    const back = awayRef.current && !away
    awayRef.current = away
    // The page moved on without him: he comes back in where nobody is reading.
    const b = bodyRef.current
    if (back && b.grounded && !b.perchId)
      b.x = chooseClearFloorX(b.x, b.y, scanPerchObstacles(), viewportWidth()) ?? b.x
  }, [away])

  /* ---------------------------------------------- the painted acts he can do */

  const sceneNow = useCallback(
    (): ActScene => ({
      places: placesOf(pathnameRef.current, stationInView()),
      night: isNightRef.current,
      winter: document.documentElement.dataset.season === 'winter',
    }),
    [],
  )

  /** Straightening a frame or reaching for a book needs one within his arm's reach. */
  const targetOf = useCallback((id: ActId): TouchTarget | null => {
    const { touch, hand } = getAct(id)
    const b = bodyRef.current
    return touch && hand && !b.perchId ? findTouchTarget(touch, hand, b, viewportWidth()) : null
  }, [])
  const canPlay = useCallback(
    (id: ActId) =>
      Boolean(REST_OF_ACT[id]) ||
      (useWarpRef.current && isActReady(id) && (!getAct(id).hand || getAct(id).touch === 'plane' || targetOf(id) !== null)),
    [targetOf],
  )

  /** Chooses ahead, one act for each posture, and fetches only those frames. */
  const planActs = useCallback(() => {
    if (!useWarpRef.current) return
    const scene = sceneNow()
    for (const stance of ['stand', 'edge', 'floor'] as const) {
      const planned = plannedRef.current[stance]
      if (planned && actFits(planned, scene)) continue
      const next = pickAct(stance, scene, recentActsRef.current, Math.random, (id) => !getAct(id).hand || targetOf(id) !== null)
      if (!next) continue
      plannedRef.current[stance] = next
      loadActFrames(next)
    }
  }, [sceneNow, targetOf])

  /** The act he does now in this posture: the planned one when it is ready and still belongs here. */
  const takeAct = useCallback(
    (stance: ActStance): ActId | null => {
      const scene = sceneNow()
      const { [stance]: planned } = plannedRef.current
      const at = planned && getAct(planned).at
      const id =
        planned && canPlay(planned) && (!at || at.some((place) => scene.places.includes(place)))
          ? planned
          : pickAct(stance, scene, recentActsRef.current, Math.random, canPlay)
      delete plannedRef.current[stance]
      if (id) recentActsRef.current = [...recentActsRef.current, id].slice(-ACT_MEMORY)
      return id
    },
    [canPlay, sceneNow],
  )

  /** Plays an act on his feet; first he walks to the thing it touches. */
  const playAct = useCallback(
    (id: ActId, line?: string | null) => {
      if (!actor) return
      const { touch, hand, beats, line: key } = getAct(id)
      const said = line !== undefined ? line : key && Math.random() < 0.55 ? lineOfRef.current(key) : null
      const target = targetOf(id)
      const start = () => {
        // A paper plane needs air: he throws it across the page, not off its near edge.
        const open = bodyRef.current.x > viewportWidth() / 2 ? 'left' : 'right'
        const facing = touch === 'plane' ? open : target?.facing
        actor.send({ type: 'PLAY_ACT', act: id, line: said, facing })
        if (touch && target) window.setTimeout(() => answerTouch(target.el, touch), 620)
        if (touch === 'plane' && hand) {
          // It leaves with the second frame, if he was not interrupted before it.
          window.setTimeout(() => {
            const { act, facing } = actor.getSnapshot().context
            const { x, y } = bodyRef.current
            if (act === id) flyPlane({ x: x + (facing === 'left' ? -hand[0] : hand[0]), y: y - hand[1] }, facing)
          }, beats[0][1] * 1000 + 40)
        }
      }
      const b = bodyRef.current
      if (target && Math.abs(target.x - b.x) > 6) {
        walkTargetRef.current = { x: target.x, perchTarget: null, then: start }
        actor.send({ type: 'START_WALK', facing: target.x < b.x ? 'left' : 'right' })
      } else {
        start()
      }
    },
    [actor, targetOf],
  )
  // The physics loop reads these without restarting when they change.
  const takeActRef = useRef(takeAct)
  const playActRef = useRef(playAct)
  useEffect(() => {
    takeActRef.current = takeAct
    playActRef.current = playAct
  }, [takeAct, playAct])

  /** Asked for by the page or the visitor: he leaves what he is doing as soon as the frames are here. */
  const requestAct = useCallback(
    (id: ActId, line: string | null) => {
      loadActFrames(id)
      const asked = performance.now()
      const attempt = () => {
        const snap = actor?.getSnapshot().context
        if (!snap || performance.now() - asked > 6_000) return
        const stance = restStance(snap)
        if (!isActReady(id) || !stance || crouchTimerRef.current || !bodyRef.current.grounded) {
          window.setTimeout(attempt, 120)
          return
        }
        if (stance === 'edge') {
          perchRiseRef.current = {
            until: loopClockRef.current + PERCH_SETTLE_SEC,
            then: () => playActRef.current(id, line),
          }
        } else {
          playActRef.current(id, line)
        }
      }
      attempt()
    },
    [actor],
  )

  useEffect(() => {
    if (!useWarpCanvas || away) return
    return subscribeCompanionAsk((id) =>
      requestAct(id, id === 'thanks' || id === 'thumb' ? lineOfRef.current(`asked.${id}`) : null),
    )
  }, [useWarpCanvas, away, requestAct])

  useEffect(() => {
    if (!useWarpCanvas || away) return
    const seqId = ACTIVITY_SEQUENCE[activity]
    if (seqId) warpCanvasRef.current?.ensureActionLoaded(seqId)
  }, [useWarpCanvas, activity, away])

  // Decisions §3: he leaves the screen to the big painted figure, unless called. Watch
  // every `[data-figure]` on the current page; the header toggle stays usable.
  // Two sources: in-flow figures (hero, still vignettes) via IntersectionObserver,
  // and the fixed studio stage, which publishes `data-studio-figure` on <html>.
  useEffect(() => {
    const root = document.documentElement
    const visibility = new Map<Element, boolean>()
    // Leave at once; come back only after the big figure has stayed gone a
    // moment, so a brief gap between stations never flashes him in and out.
    let returnTimer: number | undefined
    const sync = () => {
      const away = isBigFigureInView(visibility, stageFigureShownNow())
      window.clearTimeout(returnTimer)
      if (away) setBigFigure(true)
      else returnTimer = window.setTimeout(() => setBigFigure(false), BIG_FIGURE_RETURN_DELAY_MS)
    }
    // A figure only counts once it is properly on screen (15% in from the
    // top/bottom edges): a sliver peeking in no longer sends him away.
    const EDGE = 0.15
    const io =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver(
            (entries) => {
              for (const entry of entries) visibility.set(entry.target, entry.isIntersecting)
              sync()
            },
            { rootMargin: `-${EDGE * 100}% 0px` },
          )
    const watchFigure = (el: HTMLElement) => {
      if (visibility.has(el) || el.closest(STUDIO_STAGE_SELECTOR)) return
      // Seed from layout once, so he never flashes in before the first IO callback.
      const r = el.getBoundingClientRect()
      const h = window.innerHeight
      visibility.set(el, r.width > 0 && r.bottom > h * EDGE && r.top < h * (1 - EDGE))
      io?.observe(el)
    }
    const scanFigures = () => {
      document.querySelectorAll<HTMLElement>(BIG_FIGURE_SELECTOR).forEach(watchFigure)
      for (const el of visibility.keys()) {
        if (!el.isConnected) {
          visibility.delete(el)
          io?.unobserve(el)
        }
      }
    }
    scanFigures()
    // Figures that mount after this effect (view transitions, streamed
    // sections) are picked up too; at most one rescan per frame.
    let scanRaf = 0
    const figureWatch = new MutationObserver(() => {
      if (scanRaf) return
      scanRaf = window.requestAnimationFrame(() => {
        scanRaf = 0
        scanFigures()
        sync()
      })
    })
    const main = document.querySelector('main') ?? document.body
    figureWatch.observe(main, { childList: true, subtree: true })
    const stageWatch = new MutationObserver(sync)
    stageWatch.observe(root, { attributes: true, attributeFilter: ['data-studio-figure'] })
    sync()
    return () => {
      window.clearTimeout(returnTimer)
      if (scanRaf) window.cancelAnimationFrame(scanRaf)
      io?.disconnect()
      figureWatch.disconnect()
      stageWatch.disconnect()
    }
  }, [pathname])

  // Stepping away closes the tour (the quick menu is simply not rendered while away).
  useEffect(() => {
    if (awayForBigFigure && dialog !== 'closed') actor?.send({ type: 'CLOSE' })
  }, [awayForBigFigure, dialog, actor])

  // Close quick command menu on outside click or Escape
  useEffect(() => {
    if (!menuPos) return
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuPos(null)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuPos(null)
        triggerRef.current?.focus()
      }
    }
    window.addEventListener('mousedown', onOutside)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onOutside)
      window.removeEventListener('keydown', onKey)
    }
  }, [menuPos])

  // Timed story sequence transitions (wave, crouch, throw crash recovery, shades, stretch, floor beats)
  useEffect(() => {
    if (!actor || hiddenByVisitor || motionGate !== 'full') return
    let end: { ms: number; fire: () => void } | null = null
    if (activity === 'wave') {
      end = { ms: WAVE_MS, fire: () => actor.send({ type: 'WAVE_DONE' }) }
    } else if (activity === 'fallOnFloor') {
      end = { ms: FALL_ON_FLOOR_MS, fire: () => actor.send({ type: 'GET_UP' }) }
    } else if (activity === 'getUpPush') {
      end = { ms: GET_UP_PUSH_MS, fire: () => actor.send({ type: 'DUST_OFF', line: getReaction('dustOff') }) }
    } else if (activity === 'dustOff') {
      end = { ms: DUST_OFF_MS, fire: () => actor.send({ type: 'SHOW_ANGRY', line: getReaction('throwAngry') }) }
    } else if (activity === 'angry') {
      end = { ms: ANGRY_MS, fire: () => actor.send({ type: 'CALM_DOWN' }) }
    } else if (activity === 'crouchToSit') {
      end = { ms: SIT_TRANSITION_MS, fire: () => actor.send({ type: 'FINISH_CROUCH' }) }
    } else if (activity === 'crouchToStand') {
      end = { ms: SIT_TRANSITION_MS, fire: () => actor.send({ type: 'CALM_DOWN' }) }
    } else if (activity === 'glassesOnTransition') {
      end = { ms: 520, fire: () => actor.send({ type: 'SHADES_SETTLED' }) }
    } else if (activity === 'coolGuide') {
      end = { ms: 5_400, fire: () => actor.send({ type: 'TAKE_OFF_SHADES' }) }
    } else if (activity === 'glassesOffTransition') {
      end = { ms: 480, fire: () => actor.send({ type: 'CALM_DOWN' }) }
    } else if (activity === 'yawnStretch') {
      end = { ms: 2_500, fire: () => actor.send({ type: 'CALM_DOWN' }) }
    } else if (act && getAct(act).stance === 'stand') {
      end = { ms: getAct(act).ms ?? 3_000, fire: () => actor.send({ type: 'CALM_DOWN' }) }
    }
    if (!end) {
      activityEndRef.current = null
      return
    }
    if (livingDesktop) {
      // The painted frames are sampled on the loop clock, so the loop also
      // ends the activity: a wall-clock timer cut the last frame short
      // whenever frames ran long (dt clamp, background tab, away).
      activityEndRef.current = { act: act ?? activity, ms: end.ms, fire: end.fire }
      return () => {
        activityEndRef.current = null
      }
    }
    const id = window.setTimeout(end.fire, end.ms)
    return () => window.clearTimeout(id)
  }, [actor, activity, act, hiddenByVisitor, motionGate, getReaction, livingDesktop])

  // Single continuous 60fps fixed-timestep physics + living sub-frame animation loop
  useEffect(() => {
    if (!actor || !livingDesktop) return
    perchesRef.current = scanVisiblePerches()

    let raf = 0
    let last = performance.now()
    let elapsed = loopClockRef.current

    const stepPhysicsAndGait = (dt: number) => {
      const snap = actor.getSnapshot().context
      const act = snap.activity
      const curFacing = snap.facing
      const b = bodyRef.current
      const sq = squashRef.current
      const pend = pendulumRef.current
      const floorY = window.innerHeight - 10
      const perches = perchesRef.current

      // 007b batch 11: activity-local acting clock. The one-shot painted
      // sequences key off when the current activity started, not the global
      // loop time, so `fallRecover` / sits always play their arc from frame 0.
      const painted = act === 'act' ? snap.act : null
      const playing = painted ?? act
      if (playing !== activityClockRef.current.act) {
        activityClockRef.current = { act: playing, startedAt: elapsed }
      }
      const elapsedInAct = Math.max(0, elapsed - activityClockRef.current.startedAt)
      const pendingEnd = activityEndRef.current
      if (pendingEnd && pendingEnd.act === playing && elapsedInAct * 1000 >= pendingEnd.ms) {
        activityEndRef.current = null
        pendingEnd.fire()
      }

      // 007b warp input filters: jacket-hem cloth spring, lagged collar
      // angular velocity (~80 ms time constant) and the shared warp clock —
      // phase-locked with computeAliveIdle so CSS and canvas never drift.
      stepClothSway(clothSwayRef.current, b.vx, dt)
      laggedOmegaRef.current += (pend.omega - laggedOmegaRef.current) * Math.min(1, dt / 0.08)
      warpTimeRef.current = elapsed

      // 1. Anticipation crouch right before launching onto a card perch
      if (crouchTimerRef.current && act === 'idle') {
        const c = crouchTimerRef.current
        c.remaining -= dt
        sq.sx = 1.1
        sq.sy = 0.88
        setActivePoseDirect('crouchDown')
        // 007b batch 11: living warp mode starts fetching the jump sequence
        // right on crouch and shows the painted anticipation frame (jump01);
        // other modes keep the pose sprite and fetch nothing.
        let crouchOverrideSrc: string | undefined
        if (useWarpRef.current) {
          warpCanvasRef.current?.ensureActionLoaded('jump')
          crouchOverrideSrc =
            ACTION_SEQUENCES.jump.frameUrls[
              selectJumpFrameIndex(0, 'anticipation', 1 - c.remaining / ANTICIPATION_SEC)
            ]
        }
        // Batch 13: the painted crouch (jump01) still draws whole and
        // un-sliced, but now rides the physical anticipation coil (sink,
        // widen, lean into the launch) instead of a frozen flat frame; only
        // the pose fallback keeps the CSS squash + 2° tilt.
        if (crouchOverrideSrc) {
          const m = computePaintedActionTransform(
            'anticipation',
            ANTICIPATION_SEC - c.remaining,
            ANTICIPATION_SEC,
          )
          renderSpriteDom(
            'crouchDown',
            curFacing,
            act,
            m.sx,
            m.sy,
            m.ty,
            m.rotDeg,
            crouchOverrideSrc,
            true,
            m.tx,
          )
        } else {
          renderSpriteDom('crouchDown', curFacing, act, sq.sx, sq.sy, 2, 0)
        }
        if (c.remaining <= 0) {
          crouchTimerRef.current = null
          b.grounded = false
          b.perchId = null
          const dy = Math.max(40, b.y - c.perchTarget.top)
          const neededVy = -Math.sqrt(2 * MASCOT_GRAVITY * (dy + 58))
          b.vy = Math.max(-1580, Math.min(-600, neededVy))
          const flightSec = Math.max(0.45, Math.abs(b.vy) / MASCOT_GRAVITY + 0.16)
          b.vx = Math.max(-400, Math.min(400, (c.cx - b.x) / flightSec))
          walkTargetRef.current = { x: c.cx, perchTarget: c.perchTarget }
          impulseSquash(sq, 0.88, 1.14)
          emitDustBurst(b.x, b.y, 4, 90)
          actor.send({ type: 'START_JUMP', facing: b.vx < 0 ? 'left' : 'right' })
        }
        return
      }

      // 2. Grabbed by collar -> damped pendulum swing
      if (act === 'grabbed') {
        stepCollarPendulum(pend, 0, dt)
        stepSquashSpring(sq, dt)
        setActivePoseDirect('grabbed')
        renderSpriteDom('grabbed', curFacing, act, sq.sx, sq.sy, 0, pend.angle)
        return
      }

      // 3. Autonomous smooth-eased walk with crisp 4-beat stride cycle
      if (act === 'walk' && walkTargetRef.current && b.grounded) {
        const target = walkTargetRef.current
        const dx = target.x - b.x
        b.vx = stepWalkVelocity(b.vx, dx, 165, dt)
        b.x = Math.max(62, Math.min(viewportWidth() - 62, b.x + b.vx * dt))
        walkPhaseRef.current += (Math.abs(b.vx) * dt * Math.PI * 2) / STRIDE_PX

        const gait = computeWalkGait(walkPhaseRef.current, MASCOT_WALK_CYCLE.length)
        if (gait.frameIdx !== prevWalkSlotRef.current) {
          prevWalkSlotRef.current = gait.frameIdx
          if ((gait.frameIdx === 0 || gait.frameIdx === 2) && Math.abs(b.vx) > 55) {
            emitParticle(
              'dust',
              b.x - Math.sign(b.vx || 1) * 12,
              b.y - 2,
              -b.vx * 0.16,
              -18,
              7,
              0.36,
            )
          }
        }

        const currId = MASCOT_WALK_CYCLE[gait.frameIdx]
        setActivePoseDirect(currId)
        const leanDeg = Math.max(-6, Math.min(6, b.vx * 0.032)) + gait.tiltDeg

        // 007b walk promotion: step the approved 8-frame cycle through
        // sampleOnTwosFrame with the phase mapped to "time" (one 2π phase ==
        // one full painted cycle), so frames advance with distance travelled
        // and the painted feet never slide on the floor. Gated to living warp
        // mode only — mobile / reduced-motion / save-data keep the pose gait,
        // and `undefined` also keeps it while the frames are still decoding.
        const walkSeq = ACTION_SEQUENCES.walk
        const hasWalkFrames = useWarpRef.current && walkSeq.frameUrls.length > 0
        const walkCyclePhase = (((walkPhaseRef.current / (Math.PI * 2)) % 1) + 1) % 1
        const walkFrameIdx = hasWalkFrames
          ? sampleOnTwosFrame(
              walkCyclePhase * (walkSeq.frameUrls.length / walkSeq.fps),
              walkSeq.frameUrls.length,
              walkSeq.fps,
              true,
            )
          : -1
        const walkOverrideSrc = walkFrameIdx >= 0 ? walkSeq.frameUrls[walkFrameIdx] : undefined

        // The painted frames already carry the natural head bob and squash,
        // so an active override draws flat (bobY 0, sx/sy 1; the lean lives
        // inside the warp) to avoid double-bobbing. The canvas falls back to
        // `currId` itself until the frame is decoded; a CSS rotation would
        // slide the pinned feet.
        renderSpriteDom(
          currId,
          curFacing,
          'walk',
          walkOverrideSrc ? 1 : gait.sx,
          walkOverrideSrc ? 1 : gait.sy,
          walkOverrideSrc ? 0 : gait.bobY,
          useWarpRef.current ? 0 : leanDeg,
          walkOverrideSrc,
          // The painted walk frames carry their own anatomy: drawn whole. The
          // strip warp used walkA-C landmarks, which kinked ankles differently
          // on each of the 8 frames (shape changing between frames).
          Boolean(walkOverrideSrc),
        )

        if (Math.abs(dx) <= 6) {
          b.x = target.x
          b.vx = 0
          prevWalkSlotRef.current = -1
          if (target.perchTarget) {
            // Batch 18: jump to the exact unobstructed X he walked to, not the
            // ledge center — the center may be the spot his head covers UI.
            const cx = target.x
            crouchTimerRef.current = {
              remaining: ANTICIPATION_SEC,
              cx,
              perchTarget: target.perchTarget,
            }
            actor.send({ type: 'CALM_DOWN' })
          } else {
            walkTargetRef.current = null
            impulseSquash(sq, 1.05, 0.95)
            actor.send({ type: 'CALM_DOWN' })
            target.then?.()
          }
        }
        return
      }

      // 4. Airborne jump / throw parabolic physics -> crashes into `fallOnFloor` when thrown!
      if (!b.grounded || act === 'jump' || act === 'thrown') {
        const preVy = b.vy
        const preVx = b.vx
        const stepped = stepMascotPhysics(
          b,
          dt,
          {
            width: viewportWidth(),
            height: window.innerHeight,
            spriteWidth: DESKTOP_W,
            spriteHeight: DESKTOP_H,
            floorY,
          },
          // On his way down he passes the cards under him: he would land on their words.
          leavingPerchRef.current ? [] : perches,
          b.vy < 0,
        )
        if (stepped.grounded) leavingPerchRef.current = null
        const bouncedWall =
          Math.sign(preVx) !== 0 &&
          Math.sign(stepped.vx) !== 0 &&
          Math.sign(preVx) !== Math.sign(stepped.vx)
        if (bouncedWall) {
          impulseSquash(sq, 0.82, 1.16)
          emitDustBurst(stepped.x, stepped.y - 48, 4, 80)
        }
        bodyRef.current = stepped
        stepSquashSpring(sq, dt)

        setActivePoseDirect('jumpFall')
        // 007b batch 12: only a real jump plays the painted happy jump arc —
        // a throw shows the startled `jumpFall` pose (fallRecover preloads for
        // the landing instead), never smiling jump02..04 mid-flight. Painted
        // frames draw flat and un-sliced; the pose keeps squash + tilt.
        const airOverrideSrc =
          useWarpRef.current && act === 'jump'
            ? ACTION_SEQUENCES.jump.frameUrls[
                // Touching down stops him (vy 0), which must not read as the apex.
                selectJumpFrameIndex(stepped.vy, stepped.grounded ? 'landing' : 'airborne')
              ]
            : undefined
        if (airOverrideSrc) {
          // Batch 13: velocity-driven flight stretch + athletic lean on top of
          // the whole painted frames — still zero strip slicing.
          const m = computePaintedActionTransform(
            'airborneJump',
            elapsedInAct,
            1,
            stepped.vy,
            stepped.vx,
          )
          renderSpriteDom(
            'jumpFall',
            curFacing,
            act,
            m.sx,
            m.sy,
            m.ty,
            m.rotDeg,
            airOverrideSrc,
            true,
            m.tx,
          )
        } else {
          const airTilt = Math.max(-10, Math.min(10, stepped.vx * 0.015))
          renderSpriteDom('jumpFall', curFacing, act, sq.sx, sq.sy, 0, airTilt)
        }

        if (stepped.grounded) {
          const impact = Math.max(0.1, Math.min(0.25, Math.abs(preVy) / 1450))
          const thrown = wasThrownRef.current
          wasThrownRef.current = false
          // Batch 13: a perch touchdown hands off softly into the painted
          // perchSettle cushion (1.04/0.96) so the sitCard run flows into the
          // seated prop pose without snapping; floor and thrown landings keep
          // the full velocity-based impact squash.
          if (!thrown && stepped.perchId) {
            impulseSquash(sq, 1.04, 0.96)
          } else {
            impulseSquash(sq, 1 + impact, 1 - impact * 0.88)
          }
          // 007b batch 11: bridge holds so the painted land squash (jump05)
          // on the floor, or the painted perch settle (sitCard run), reads
          // clearly right after touchdown before the next activity pose.
          if (!thrown && !stepped.perchId) landHoldUntilRef.current = elapsed + LAND_HOLD_SEC
          emitDustBurst(stepped.x, stepped.y, thrown ? 8 : 5, thrown ? 140 : 105)

          const pTarget = walkTargetRef.current?.perchTarget
          walkTargetRef.current = null
          if (!thrown && stepped.perchId) {
            // Up on the ledge: he sits down on its edge, or stays on his feet a while.
            const standing = Math.random() < 0.3 ? takeActRef.current('stand') : null
            if (standing) {
              landHoldUntilRef.current = elapsed + LAND_HOLD_SEC
              actor.send({ type: 'LAND', wasThrown: false, angryLine: '' })
              window.setTimeout(() => {
                // Someone may have asked him for something while he was landing.
                if (!actor.getSnapshot().context.act) playActRef.current(standing)
              }, LAND_HOLD_SEC * 1000)
            } else {
              perchSettleUntilRef.current = elapsed + PERCH_SETTLE_SEC
              actor.send(sitWith(takeActRef.current('edge') ?? 'edgeCoffee', pTarget ? curFacing : undefined))
            }
          } else {
            actor.send({
              type: 'LAND',
              wasThrown: thrown,
              angryLine: getReaction('throwAngry'),
            })
          }
        }
        return
      }

      // 5. Grounded / floor-living / action sub-frame beats (typing, blinking, waving, dusting, reading)
      stepSquashSpring(sq, dt)
      const stance = restStance(snap)
      const isSittingPerch = stance === 'edge'
      const rise = perchRiseRef.current
      if (rise && (!isSittingPerch || !b.perchId || elapsed >= rise.until)) {
        perchRiseRef.current = null
        if (isSittingPerch && b.perchId) {
          rise.then()
          return
        }
      }
      const isFloorPose =
        stance === 'floor' || act === 'fallOnFloor' || act === 'getUpPush'

      let altFrame = false
      if (act === 'idle') {
        if (elapsed >= blinkRef.current.nextAt) {
          blinkRef.current.until = elapsed + 0.135
          blinkRef.current.nextAt = elapsed + 3.0 + Math.random() * 2.5
        }
        altFrame = elapsed < blinkRef.current.until
      } else if (act === 'floorLaptop') {
        if (elapsed >= subFrameRef.current.nextAt) {
          subFrameRef.current.alt = !subFrameRef.current.alt
          subFrameRef.current.nextAt = elapsed + 0.24 + Math.random() * 0.16
        }
        altFrame = subFrameRef.current.alt
      } else if (act === 'floorBook') {
        if (elapsed >= subFrameRef.current.nextAt) {
          subFrameRef.current.alt = !subFrameRef.current.alt
          subFrameRef.current.nextAt = elapsed + (subFrameRef.current.alt ? 0.55 : 2.1)
        }
        altFrame = subFrameRef.current.alt
      } else if (act === 'wave' || act === 'dustOff') {
        if (elapsed >= subFrameRef.current.nextAt) {
          subFrameRef.current.alt = !subFrameRef.current.alt
          // Batch 21: the fallback 2-frame wave beat runs at the sequence's
          // 9 fps cadence; dustOff keeps its calmer brushing rhythm.
          subFrameRef.current.nextAt = elapsed + (act === 'wave' ? 0.15 : 0.25)
        }
        altFrame = subFrameRef.current.alt
      }

      // While his arm is still on its way up (or down) the resting pose stands in
      // for a painted frame that is not decoded yet, never the raised hand.
      const armMoving = act === 'wave' && selectWaveFrameIndex(elapsedInAct, WAVE_MS / 1000) >= 3
      const curPose = armMoving ? 'idle' : poseForActivity(act, altFrame, painted)
      setActivePoseDirect(curPose)

      const cursorDx = cursorRef.current.active ? cursorRef.current.x - b.x : 0
      const cursorDy = cursorRef.current.active ? cursorRef.current.y - (b.y - 84) : 0
      const alive = computeAliveIdle(
        elapsed,
        cursorDx,
        cursorDy,
        hoverRef.current,
        isSittingPerch || isFloorPose,
      )

      // 007b batch 17: everyday micro-life for calm resting poses — computed
      // once per tick so the steam emitter and the calm-pose render share the
      // exact same sample (sip nods, page turns, typing bursts).
      const micro = computeRestMicroLife(act, elapsedInAct)

      // Ambient coffee steam wisps & dust-off specks
      if (act === 'floorCoffee' || act === 'sitCoffee') {
        steamCdRef.current -= dt
        if (steamCdRef.current <= 0) {
          // Warm steam curls rise right after each sip's satisfied exhale.
          steamCdRef.current = micro.sipExhale ? 0.24 : 0.5 + Math.random() * 0.35
          const mugY = act === 'floorCoffee' ? b.y - 68 : b.y - 82
          emitParticle(
            'steam',
            b.x + (act === 'floorCoffee' ? 12 : -5) + (Math.random() - 0.5) * 6,
            mugY,
            (Math.random() - 0.5) * 9,
            -26,
            6.5,
            1.6,
          )
        }
      } else if (painted && getAct(painted).steam) {
        steamCdRef.current -= dt
        if (steamCdRef.current <= 0) {
          steamCdRef.current = 0.5 + Math.random() * 0.35
          const [dx, up] = getAct(painted).steam!
          emitParticle('steam', b.x + dx + (Math.random() - 0.5) * 5, b.y - up, (Math.random() - 0.5) * 9, -26, 6, 1.5)
        }
      } else if (act === 'dustOff') {
        dustOffCdRef.current -= dt
        if (dustOffCdRef.current <= 0) {
          dustOffCdRef.current = 0.2
          const side = altFrame ? -1 : 1
          emitParticle(
            'dust',
            b.x + side * 14,
            b.y - 88,
            side * (28 + Math.random() * 34),
            -12 - Math.random() * 16,
            6.5,
            0.52,
          )
        }
      }

      if (useWarpRef.current) {
        // 007b §9.4 no double breathing: the chest band breathes inside the
        // warp, so the CSS box keeps only squash + hover scale + glance and
        // hover lifts (alive.sx/alive.sy and the breath share of alive.ty are
        // intentionally dropped here).
        const hoverScale = hoverRef.current ? 1.035 : 1
        const breathTy = Math.sin(elapsed * 1.75) * -1.1
        // 007b batch 11 on-twos acting arc, living warp mode only: painted
        // land squash after a floor jump, perch settle onto sitCard, sit/stand
        // through sitFloor, and the post-throw upset run (fallRecover). An
        // in-flight frame simply never shows — draw() falls back to curPose.
        // Batch 13: each override also records which physical acting curve
        // drives it, so `computePaintedActionTransform` adds the 60fps weight
        // (anticipation, cushions, impact shudder, push-up drive, brush
        // oscillations) on top of the whole, un-sliced painted frame.
        let overrideSrc: string | undefined
        let acting: { kind: PaintedActionKind; elapsed: number; dur: number } | null = null
        let anchorLiftPx = 0
        if (act === 'idle' && elapsed < landHoldUntilRef.current) {
          const landed = 1 - (landHoldUntilRef.current - elapsed) / LAND_HOLD_SEC
          overrideSrc = ACTION_SEQUENCES.jump.frameUrls[selectJumpFrameIndex(0, 'landing', landed)]
          acting = {
            kind: 'landHold',
            elapsed: LAND_HOLD_SEC - (landHoldUntilRef.current - elapsed),
            dur: LAND_HOLD_SEC,
          }
        } else if (isSittingPerch && (perchRiseRef.current || elapsed < perchSettleUntilRef.current)) {
          const rising = perchRiseRef.current
          const since = elapsed - ((rising?.until ?? perchSettleUntilRef.current) - PERCH_SETTLE_SEC)
          const settleIdx = sampleOnTwosFrame(
            since,
            ACTION_SEQUENCES.sitCard.frameUrls.length,
            PERCH_SETTLE_FPS,
            false,
            Boolean(rising),
          )
          overrideSrc = ACTION_SEQUENCES.sitCard.frameUrls[settleIdx]
          // The frames before SEATED_FROM still stand/squat on the ledge (feet at the 308
          // baseline) but the box is anchored for the seated pose: lift them
          // so the feet meet the card instead of sinking 44 px into it.
          if (settleIdx < SEATED_FROM) anchorLiftPx = SIT_TO_STAND_ANCHOR_PX
          acting = {
            kind: rising ? 'crouchToStand' : 'perchSettle',
            elapsed: since,
            dur: PERCH_SETTLE_SEC,
          }
        } else if (act === 'crouchToSit' || act === 'crouchToStand') {
          overrideSrc =
            ACTION_SEQUENCES.sitFloor.frameUrls[
              sampleOnTwosFrame(
                elapsedInAct,
                ACTION_SEQUENCES.sitFloor.frameUrls.length,
                SIT_TRANSITION_FPS,
                false,
                act === 'crouchToStand',
              )
            ]
          acting = { kind: act, elapsed: elapsedInAct, dur: SIT_TRANSITION_MS / 1000 }
        } else if (
          act === 'fallOnFloor' ||
          act === 'getUpPush' ||
          act === 'dustOff' ||
          act === 'angry'
        ) {
          overrideSrc =
            ACTION_SEQUENCES.fallRecover.frameUrls[
              selectFallRecoverFrameIndex(act, elapsedInAct)
            ]
          acting = {
            kind: act,
            elapsed: elapsedInAct,
            dur:
              act === 'fallOnFloor'
                ? FALL_ON_FLOOR_MS / 1000
                : act === 'getUpPush'
                  ? GET_UP_PUSH_MS / 1000
                  : act === 'dustOff'
                    ? DUST_OFF_MS / 1000
                    : ANGRY_MS / 1000,
          }
        } else if (act === 'wave') {
          // The arm is raised, then the greeting plays the locked-body wrist cycle
          // (neutral -> inward -> neutral -> outward) under the warm greeting
          // sway, instead of flipping between the two old mismatched bodies.
          overrideSrc = ACTION_SEQUENCES.wave.frameUrls[selectWaveFrameIndex(elapsedInAct, WAVE_MS / 1000)]
          acting = { kind: 'wave', elapsed: elapsedInAct, dur: WAVE_MS / 1000 }
        }
        // Batch 13: painted acting frames ride their physical curve — GPU-
        // composited translate/rotate/scale on the whole, un-sliced sprite
        // (zero double warp, zero breath offset) — while the living pose keeps
        // the squash + hover + glance + breath warp as before.
        if (overrideSrc && acting) {
          const m = computePaintedActionTransform(acting.kind, acting.elapsed, acting.dur)
          renderSpriteDom(
            curPose,
            curFacing,
            act,
            m.sx,
            m.sy,
            m.ty - anchorLiftPx,
            m.rotDeg,
            overrideSrc,
            true,
            m.tx,
          )
        } else if (painted) {
          // A painted act: its frame drawn whole, with his breath and weight on it.
          const life = actLife(elapsedInAct)
          renderSpriteDom(
            curPose,
            getAct(painted).turns ? curFacing : 'right',
            act,
            life.sx * hoverScale,
            life.sy * hoverScale,
            life.ty,
            life.rotDeg,
            sampleActFrame(painted, elapsedInAct),
            true,
          )
        } else {
          // Batch 17: calm resting poses layer their everyday micro-life
          // (sip nods, page turns, typing bursts) on top of the living warp.
          renderSpriteDom(
            curPose,
            curFacing,
            act,
            sq.sx * hoverScale,
            sq.sy * hoverScale,
            alive.ty - breathTy + micro.ty,
            alive.rotDeg + micro.rotDeg,
            undefined,
            false,
            micro.tx,
          )
        }
      } else {
        renderSpriteDom(
          curPose,
          curFacing,
          act,
          sq.sx * alive.sx,
          sq.sy * alive.sy,
          alive.ty,
          alive.rotDeg,
        )
      }
    }

    const renderParticles = (dt: number) => {
      const alive: MascotParticle[] = []
      for (const p of particlesRef.current) {
        if (stepMascotParticle(p, dt)) alive.push(p)
      }
      particlesRef.current = alive
      for (let i = 0; i < MAX_PARTICLES; i++) {
        const el = particleElsRef.current[i]
        if (!el) continue
        const p = alive[i]
        if (!p) {
          if (el.style.opacity !== '0') el.style.opacity = '0'
          continue
        }
        const t = p.age / p.life
        const alpha = (p.kind === 'dust' ? 0.62 : 0.5) * (1 - t) * Math.min(1, t * 5)
        // Composite-only per frame: a fixed 16 px dot scaled by transform; the
        // class is touched only when the slot changes kind (no layout/style
        // recalc at 60 fps).
        const cls = `mascot-particle mascot-particle--${p.kind}`
        if (el.className !== cls) el.className = cls
        const scale = p.size / PARTICLE_BASE_PX
        el.style.transform = `translate3d(${(p.x - PARTICLE_BASE_PX / 2).toFixed(1)}px, ${(p.y - PARTICLE_BASE_PX / 2).toFixed(1)}px, 0) scale(${scale.toFixed(3)})`
        el.style.opacity = alpha.toFixed(3)
      }
    }

    let syncedScrollY = Number.NaN
    const tick = (now: number) => {
      if (!document.hidden && !awayRef.current) {
        let dt = (now - last) / 1000
        if (dt > 0.05) dt = 0.05
        elapsed += dt
        loopClockRef.current = elapsed
        // Every screen frame advances physics by its real duration, split into
        // steps of at most 1/60 s (stable integration), then paints once. A
        // fixed 1/60 accumulator gave 0 or 2 steps per frame: visible judder,
        // worst on 120/144 Hz screens.
        // Perches live in document space: follow scroll here, every frame,
        // instead of re-measuring layout in a scroll handler (that lagged a
        // frame behind and left him hovering over / sunk into the card).
        const sy = window.scrollY
        if (sy !== syncedScrollY) {
          syncedScrollY = sy
          syncPerchesToScroll(perchesRef.current, sy)
        }
        const perchedBody = bodyRef.current
        if (perchedBody.perchId && perchedBody.grounded) {
          const perch = perchesRef.current.find((p) => p.id === perchedBody.perchId)
          if (perch) {
            perchedBody.x += followPerch(perch) ?? 0
            perchedBody.y = perch.top
          }
        }
        const steps = Math.max(1, Math.ceil(dt / FIXED_DT - 1e-6))
        const h = dt / steps
        batchingPaintRef.current = true
        try {
          for (let i = 0; i < steps; i++) stepPhysicsAndGait(h)
        } finally {
          batchingPaintRef.current = false
        }
        const paint = pendingPaintRef.current
        pendingPaintRef.current = null
        if (paint) paintSpriteDomImpl(...paint)
        renderParticles(dt)
      }
      last = now
      raf = window.requestAnimationFrame(tick)
    }

    raf = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(raf)
  }, [actor, livingDesktop, emitDustBurst, emitParticle, getReaction, paintSpriteDomImpl, renderSpriteDom, setActivePoseDirect])

  // Refresh cached perches on scroll & gracefully hop down if perched card scrolls out of view
  useEffect(() => {
    if (!actor || !livingDesktop) return
    // Layout shifts (late images, fonts, accordions) move cards without a
    // scroll: re-measure once per frame at most when the document resizes.
    let rescanRaf = 0
    const rescan = () => {
      if (rescanRaf) return
      rescanRaf = window.requestAnimationFrame(() => {
        rescanRaf = 0
        perchesRef.current = scanVisiblePerches()
      })
    }
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(rescan) : null
    ro?.observe(document.body)
    const onScroll = () => {
      const b = bodyRef.current
      if (!b.perchId) return
      const sy = window.scrollY
      const current = perchesRef.current.find((p) => p.id === b.perchId)
      const top = current ? (typeof current.docTop === 'number' ? current.docTop - sy : current.top) : Number.NaN
      const offSide = b.x < 40 || b.x > viewportWidth() - 40
      const gone = current && followPerch({ ...current }) === null
      if (!current || gone || offSide || top < HIGHEST_PERCH - 20 || top > window.innerHeight - 60) {
        leavingPerchRef.current = b.perchId
        b.perchId = null
        b.grounded = false
        b.vy = 40
        walkTargetRef.current = null
        actor.send({ type: 'START_JUMP', facing: actor.getSnapshot().context.facing })
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      ro?.disconnect()
      if (rescanRaf) window.cancelAnimationFrame(rescanRaf)
    }
  }, [actor, livingDesktop])

  // His own life: every few seconds the next move (companion-acts.ts, `nextMove`)
  // from where he is: an act, a walk, up onto something, down on the floor.
  useEffect(() => {
    if (!actor || !livingDesktop || dialog !== 'closed' || menuPos || away) return
    const stance = restStance({ activity, act })
    if (!stance || (act && stance === 'stand')) return
    const footing: Footing = stance !== 'stand' ? stance : bodyRef.current.perchId ? 'ledge' : 'ground'
    if (stayRef.current.footing !== footing) stayRef.current = { footing, done: 0 }
    planActs()

    const hopDown = () => {
      const b = bodyRef.current
      leavingPerchRef.current = b.perchId
      b.perchId = null
      b.grounded = false
      b.vy = -290
      b.vx = b.x < viewportWidth() / 2 ? 200 : -200
      impulseSquash(squashRef.current, 0.9, 1.12)
      emitDustBurst(b.x, b.y, 4, 85)
      actor.send({ type: 'START_JUMP', facing: b.vx < 0 ? 'left' : 'right' })
    }

    const walkTo = (x: number) => {
      const { x: from } = bodyRef.current
      if (Math.abs(x - from) < 20) return false
      walkTargetRef.current = { x, perchTarget: null }
      actor.send({ type: 'START_WALK', facing: x < from ? 'left' : 'right' })
      return true
    }
    /** Standing in front of words on the ground: where he would not, if there is such a place. */
    const aside = () => {
      if (footing !== 'ground') return null
      const { x, y } = bodyRef.current
      const clear = chooseClearFloorX(x, y, scanPerchObstacles(), viewportWidth())
      return clear !== null && Math.abs(clear - x) >= 20 ? clear : null
    }

    /** Carries out one move; false when nothing here allows it. */
    const make = (move: Move): boolean => {
      const b = bodyRef.current
      switch (move) {
        case 'act': {
          const id = takeAct('stand')
          if (id) playAct(id)
          return id !== null
        }
        case 'rest':
          actor.send(
            isNightRef.current
              ? { type: 'STRETCH', line: getReaction('yawnNight') }
              : { type: 'PUT_ON_SHADES', line: getReaction('shadesOn') },
          )
          return true
        case 'walk': {
          const stride = 150 + Math.random() * 260
          const right = b.x < viewportWidth() * (0.35 + Math.random() * 0.3)
          const wish = Math.max(96, Math.min(viewportWidth() - 96, b.x + (right ? stride : -stride)))
          const x = chooseClearFloorX(wish, b.y, scanPerchObstacles(), viewportWidth()) ?? wish
          return walkTo(x)
        }
        case 'climb': {
          const perches = scanVisiblePerches()
          perchesRef.current = perches
          // Only where his head stays clear of headings, links and fields.
          const obstacles = scanPerchObstacles()
          const best = selectBestPerch(perches, b.x, viewportWidth(), window.innerHeight, obstacles)
          const clearX = best ? chooseClearPerchX(best, b.x, obstacles) : null
          if (!best || clearX === null) return false
          const x = Math.max(84, Math.min(viewportWidth() - 84, clearX))
          walkTargetRef.current = { x, perchTarget: best }
          actor.send({ type: 'START_WALK', facing: x < b.x ? 'left' : 'right' })
          return true
        }
        case 'sit':
        case 'swap': {
          const onFloor = footing === 'ground' || footing === 'floor'
          const id = takeAct(onFloor ? 'floor' : 'edge')
          if (!id) return false
          if (move === 'sit' && !onFloor) perchSettleUntilRef.current = loopClockRef.current + PERCH_SETTLE_SEC
          actor.send(sitWith(id))
          return true
        }
        case 'up':
          actor.send({ type: 'STAND_UP' })
          return true
        case 'down':
          if (footing === 'ledge') hopDown()
          else perchRiseRef.current = { until: loopClockRef.current + PERCH_SETTLE_SEC, then: hopDown }
          return true
      }
    }

    let timer = 0
    const step = () => {
      if (document.hidden || dragRef.current || crouchTimerRef.current || perchRiseRef.current) {
        timer = window.setTimeout(step, 1_200)
        return
      }
      const clear = aside()
      if (clear !== null && walkTo(clear)) return
      const move = nextMove(footing, stayRef.current.done, movesRef.current)
      stayRef.current.done += 1
      movesRef.current = [...movesRef.current, move].slice(-3)
      // Nothing to climb here: he does something else where he stands.
      if (!make(move) && !(footing === 'ground' && (make('act') || make('sit')))) timer = window.setTimeout(step, 1_200)
    }
    const pause =
      stance === 'stand'
        ? aside() !== null
          ? 500
          : 1_400 + Math.random() * 1_900
        : stance === 'floor'
          ? 6_800 + Math.random() * 3_200
          : 5_600 + Math.random() * 3_000
    timer = window.setTimeout(step, pause)
    return () => window.clearTimeout(timer)
  }, [actor, livingDesktop, dialog, menuPos, activity, act, away, emitDustBurst, getReaction, planActs, playAct, takeAct])

  // Pointer drag + collar pendulum + velocity throw handlers
  const onPointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!livingDesktop || !actor || event.button !== 0) return
    setMenuPos(null)
    event.currentTarget.setPointerCapture(event.pointerId)
    const now = performance.now()
    const b = bodyRef.current
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      offsetX: event.clientX - b.x,
      offsetY: event.clientY - b.y,
      dragging: false,
      prevVx: 0,
      samples: [{ x: event.clientX, y: event.clientY, t: now }],
    }
  }

  const onPointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current
    if (!d || d.pointerId !== event.pointerId || !actor) return
    const dist = Math.hypot(event.clientX - d.startX, event.clientY - d.startY)
    if (!d.dragging && dist > 6) {
      d.dragging = true
      walkTargetRef.current = null
      crouchTimerRef.current = null
      // Batch 12: grabbing him cancels any painted hold mid-read.
      landHoldUntilRef.current = 0
      perchSettleUntilRef.current = 0
      perchRiseRef.current = null
      wasThrownRef.current = false
      pendulumRef.current = createPendulum()
      impulseSquash(squashRef.current, 0.94, 1.07)
      leavingPerchRef.current = null
      actor.send({ type: 'GRAB' })
    }
    if (!d.dragging) return

    const now = performance.now()
    const prev = d.samples[d.samples.length - 1]
    const segDt = Math.max(0.008, (now - (prev?.t ?? now)) / 1000)
    const curVx = prev ? (event.clientX - prev.x) / segDt : 0
    const horizAccel = (curVx - d.prevVx) / segDt
    d.prevVx = curVx
    d.samples.push({ x: event.clientX, y: event.clientY, t: now })
    if (d.samples.length > 6) d.samples.shift()

    stepCollarPendulum(pendulumRef.current, horizAccel, Math.min(segDt, 0.04))

    const nx = Math.max(58, Math.min(viewportWidth() - 58, event.clientX - d.offsetX))
    const ny = Math.max(DESKTOP_H, Math.min(window.innerHeight - 10, event.clientY - d.offsetY))
    bodyRef.current = { ...bodyRef.current, x: nx, y: ny, vx: 0, vy: 0, grounded: false, perchId: null }
  }

  const onPointerUp = (event: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current
    if (!d || d.pointerId !== event.pointerId || !actor) return
    dragRef.current = null

    if (!d.dragging) {
      if (dialog === 'closed') {
        setDialogAnchor({
          left: Math.max(16, Math.min(viewportWidth() - 352, Math.round(bodyRef.current.x - 168))),
          bottom: Math.max(
            96,
            Math.min(window.innerHeight - 360, Math.round(window.innerHeight - bodyRef.current.y + 158)),
          ),
        })
        actor.send({ type: 'OPEN' })
      } else {
        actor.send({ type: 'CLOSE' })
      }
      return
    }

    const now = performance.now()
    const first = d.samples[0]
    const dt = Math.max(0.016, (now - (first?.t ?? now)) / 1000)
    const rawVx = first ? (event.clientX - first.x) / dt : 0
    const rawVy = first ? (event.clientY - first.y) / dt : 0
    const vx = Math.max(-960, Math.min(960, rawVx))
    const vy = Math.max(-960, Math.min(460, rawVy))

    bodyRef.current.vx = vx
    bodyRef.current.vy = vy
    bodyRef.current.grounded = false
    wasThrownRef.current = true
    // Batch 12: the throw invalidates any painted hold still on the clock.
    landHoldUntilRef.current = 0
    perchSettleUntilRef.current = 0
    perchRiseRef.current = null
    pendulumRef.current = createPendulum()
    impulseSquash(squashRef.current, 0.9, 1.12)
    perchesRef.current = scanVisiblePerches()

    actor.send({
      type: 'THROW',
      facing: vx < -40 ? 'left' : 'right',
      angryLine: getReaction('throwAngry'),
    })
  }

  const openQuickMenu = () => {
    if (!livingDesktop) return
    const menuW = 228
    const menuH = 360
    const b = bodyRef.current
    const placeLeft = b.x > viewportWidth() * 0.5
    const rawLeft = placeLeft ? b.x - menuW - 76 : b.x + 76
    const clampedLeft = Math.max(16, Math.min(viewportWidth() - menuW - 16, Math.round(rawLeft)))
    const rawTop = b.y - 170
    const clampedTop = Math.max(88, Math.min(window.innerHeight - menuH - 16, Math.round(rawTop)))
    setMenuPos({ left: clampedLeft, top: clampedTop })
  }

  const runMenuAction = (cmd: 'tour' | 'laptop' | 'coffee' | 'book' | 'shades' | 'stretch' | 'surprise' | 'hide') => {
    setMenuPos(null)
    setFocusAvoid(false)
    if (!actor) return
    const isPerched =
      livingDesktop && Boolean(bodyRef.current.perchId) && restStance(actor.getSnapshot().context) === 'edge'
    if (cmd === 'tour') {
      setDialogAnchor({
        left: Math.max(16, Math.min(viewportWidth() - 352, Math.round(bodyRef.current.x - 168))),
        bottom: Math.max(
          96,
          Math.min(window.innerHeight - 360, Math.round(window.innerHeight - bodyRef.current.y + 158)),
        ),
      })
      actor.send({ type: 'OPEN' })
    } else if (cmd === 'surprise') {
      const scene = sceneNow()
      const fresh = ACT_IDS.filter(
        (id) => getAct(id).stance === 'stand' && !getAct(id).hand && actFits(id, scene) && !recentActsRef.current.includes(id),
      )
      const id = fresh[Math.floor(Math.random() * fresh.length)]
      if (!id) return
      recentActsRef.current = [...recentActsRef.current, id].slice(-ACT_MEMORY)
      const key = getAct(id).line
      requestAct(id, key ? lineOfRef.current(key) : null)
    } else if (cmd === 'hide') {
      writeCompanionHidden(true)
      actor.send({ type: 'HIDE' })
    } else if (isPerched && (cmd === 'laptop' || cmd === 'coffee' || cmd === 'book')) {
      // He is already sitting on a card: he only changes what is in his hands.
      actor.send({
        type: 'PERCH_SIT',
        activity: cmd === 'laptop' ? 'sitLaptop' : cmd === 'coffee' ? 'sitCoffee' : 'sitBook',
      })
    } else if (cmd === 'laptop' || cmd === 'coffee' || cmd === 'book') {
      bodyRef.current.perchId = null
      bodyRef.current.y = Math.max(DESKTOP_H + 20, window.innerHeight - 10)
      bodyRef.current.grounded = true
      const next: FloorActivity =
        cmd === 'laptop' ? 'floorLaptop' : cmd === 'coffee' ? 'floorCoffee' : 'floorBook'
      actor.send({ type: 'CROUCH_DOWN', next })
    } else {
      const start = () =>
        actor.send(
          cmd === 'shades'
            ? { type: 'PUT_ON_SHADES', line: getReaction('shadesOn') }
            : { type: 'STRETCH', line: getReaction('yawnNight') },
        )
      if (isPerched) {
        perchRiseRef.current = { until: loopClockRef.current + PERCH_SETTLE_SEC, then: start }
      } else {
        start()
      }
    }
  }

  // Focus-avoidance (ignore focus inside mascot trigger, quick menu, or unmounted body fallback).
  // The focused control can also meet him later, by scrolling or because he walks:
  // while something is focused the check repeats, and it costs nothing otherwise.
  useEffect(() => {
    let again = 0
    const onFocus = () => {
      window.clearTimeout(again)
      const active = document.activeElement
      const host = livingDesktop ? actorElRef.current : cornerDockRef.current
      if (
        !active ||
        !(active instanceof HTMLElement) ||
        active === document.body ||
        !host ||
        host.contains(active) ||
        // His own corner button never fades him: pressing it is how he is called.
        active.closest('[data-companion-toggle]') ||
        menuRef.current?.contains(active)
      ) {
        setFocusAvoid(false)
        return
      }
      const focusRect = active.getBoundingClientRect()
      const hostRect = host.getBoundingClientRect()
      if (hostRect.width === 0 || hostRect.height === 0) {
        setFocusAvoid(false)
        return
      }
      setFocusAvoid(rectsOverlap(focusRect, hostRect, 14))
      again = window.setTimeout(onFocus, FOCUS_RECHECK_MS)
    }
    document.addEventListener('focusin', onFocus)
    document.addEventListener('focusout', onFocus)
    return () => {
      window.clearTimeout(again)
      document.removeEventListener('focusin', onFocus)
      document.removeEventListener('focusout', onFocus)
    }
  }, [livingDesktop, dialog, menuPos])

  // Never on the page's words: on a window without a free side margin he steps
  // aside while something readable or pressable is under him, and is back once
  // his spot is clear. An open tour or menu, or a drag, is the visitor's choice.
  useEffect(() => {
    let timer = 0
    const check = () => {
      window.clearTimeout(timer)
      const host = livingDesktop ? spriteBoxRef.current : triggerRef.current
      if (
        !host ||
        hiddenByVisitor ||
        called ||
        awayForBigFigure ||
        window.innerWidth >= COMPANION_ROOMY_WIDTH
      ) {
        return setAside(false)
      }
      const busy =
        dialog !== 'closed' ||
        Boolean(menuPos) ||
        Boolean(dragRef.current) ||
        host.contains(document.activeElement) ||
        triggerRef.current?.contains(document.activeElement)
      const over = !busy && coversPageContent(host.getBoundingClientRect())
      setAside(over)
      // While he is out, he walks and the page can change under him: look
      // again. Aside, he waits for the page to move.
      if (!over) timer = window.setTimeout(check, WORDS_RECHECK_MS)
    }
    const later = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(check, WORDS_SETTLE_MS)
    }
    check()
    window.addEventListener('scroll', later, { passive: true })
    window.addEventListener('resize', later, { passive: true })
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('scroll', later)
      window.removeEventListener('resize', later)
    }
  }, [actor, livingDesktop, dialog, menuPos, hiddenByVisitor, called, awayForBigFigure, pathname])

  // 008: sound cues. With sound on from an earlier visit, nothing is created
  // until the first click or key press on the page (no autoplay).
  useEffect(() => (soundOn ? armSoundOnFirstGesture() : undefined), [soundOn])

  const voiceLocale: 'en' | 'ar' = locale === 'ar' ? 'ar' : 'en'
  const prevDialogRef = useRef(dialog)
  useEffect(() => {
    if (prevDialogRef.current === 'closed' && dialog !== 'closed') {
      playCue('open')
      // He says the greeting out loud when the tour opens on it.
      if (dialog === 'prompt') {
        const id = voiceLineFor(tour.greeting, voiceLocale)
        if (id) playVoiceLine(id, voiceLocale)
      }
    }
    prevDialogRef.current = dialog
  }, [dialog, tour.greeting, voiceLocale])

  // Reaction bubbles (thrown, dust-off, night yawn, shades) are spoken too, once
  // each, and only while the bubble can be read: never a voice without its words.
  const bubbleShown =
    livingDesktop && !away && dialog === 'closed' && !menuPos ? bubble : null
  const spokenRef = useRef<string | null>(null)
  useEffect(() => {
    if (!bubble) spokenRef.current = null
    if (!bubbleShown || spokenRef.current === bubbleShown) return
    spokenRef.current = bubbleShown
    const id = voiceLineFor(bubbleShown, voiceLocale)
    if (id) playVoiceLine(id, voiceLocale)
  }, [bubble, bubbleShown, voiceLocale])

  const prevActivityRef = useRef(activity)
  useEffect(() => {
    const prev = prevActivityRef.current
    prevActivityRef.current = activity
    const cue = act ? getAct(act).cue : prev !== activity ? activitySoundCue(prev, activity) : null
    if (cue) playCue(cue)
  }, [activity, act])

  const toggleSound = useCallback(() => {
    const next = !soundOn
    writeSoundOn(next)
    if (next) {
      unlockSound()
      // Confirms the switch with the softest cue once the context is awake.
      window.setTimeout(() => playCue('tap'), 60)
    } else {
      suspendSound()
    }
  }, [soundOn])

  // Close the tour when navigation STARTS (a page link outside the tour, or
  // back/forward), not when the new route commits: that commit can land after
  // the visitor has already reopened the tour on the new page.
  const dialogOpenRef = useRef(false)
  useEffect(() => {
    dialogOpenRef.current = dialog !== 'closed'
  }, [dialog])
  useEffect(() => {
    if (!actor) return
    const onLinkClick = (event: MouseEvent) => {
      if (!dialogOpenRef.current) return
      const link = (event.target as Element | null)?.closest?.('a[href]')
      if (!(link instanceof HTMLAnchorElement)) return
      if (link.closest('[data-companion-dialog]') || link.origin !== window.location.origin) return
      actor.send({ type: 'CLOSE' })
    }
    const onPopState = () => {
      if (dialogOpenRef.current) actor.send({ type: 'CLOSE' })
    }
    document.addEventListener('click', onLinkClick, true)
    window.addEventListener('popstate', onPopState)
    return () => {
      document.removeEventListener('click', onLinkClick, true)
      window.removeEventListener('popstate', onPopState)
    }
  }, [actor])

  // Escape dismissal & focus restoration
  useEffect(() => {
    if (dialog === 'closed') {
      if (wasOpenRef.current) {
        wasOpenRef.current = false
        window.requestAnimationFrame(() => triggerRef.current?.focus())
      }
      return
    }
    wasOpenRef.current = true
    window.requestAnimationFrame(() => closeBtnRef.current?.focus())

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        actor?.send({ type: 'CLOSE' })
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [actor, dialog])

  const dockVisible = shouldShowCompanionDock({ hiddenByVisitor, isPrint })

  // The corner button turns around what is really on screen.
  const out = Boolean(actor) && dockVisible && !away
  useEffect(() => {
    const root = document.documentElement
    root.dataset[COMPANION_OUT_ATTR] = String(out)
    return () => void delete root.dataset[COMPANION_OUT_ATTR]
  }, [out])

  if (!dockVisible) return null

  const routeHint = resolveRouteHint(pathname, tour.routeHints)
  const branch = selectedBranch ? tour.branches[selectedBranch] : null
  const isDialogOpen = dialog !== 'closed'
  const dialogDir = locale === 'ar' ? 'rtl' : 'ltr'
  const showLaptopGlow =
    livingDesktop &&
    ((activity === 'floorLaptop' && Boolean(loadedPoses.sitFloorLaptopA)) ||
      (activity === 'sitLaptop' && Boolean(loadedPoses.sitLaptop)))

  const renderDialog = (inlineStyle?: React.CSSProperties) => (
    <div
      id="companion-tour-dialog"
      role="dialog"
      aria-modal="false"
      aria-label={t('dialogLabel')}
      data-companion-dialog=""
      dir={dialogDir}
      style={inlineStyle}
      className="companion-dialog pointer-events-auto"
    >
      <div className="flex items-center justify-between gap-2 border-b border-ink-line/15 pb-2.5">
        <span className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-muted uppercase">
          <span aria-hidden="true" className="size-2 rounded-full bg-accent" />
          <span>{t('restoreLabel')}</span>
        </span>

        <div className="flex items-center gap-1">
          <button
            type="button"
            data-companion-sound=""
            aria-pressed={soundOn}
            onClick={toggleSound}
            aria-label={t('soundLabel')}
            title={t('soundLabel')}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-muted transition-colors hover:bg-bg hover:text-ink aria-pressed:text-accent"
          >
            {soundOn ? (
              <Volume2 aria-hidden="true" className="size-4" />
            ) : (
              <VolumeX aria-hidden="true" className="size-4" />
            )}
          </button>
          <button
            type="button"
            data-companion-hide
            onClick={() => {
              writeCompanionHidden(true)
              actor?.send({ type: 'HIDE' })
            }}
            aria-label={t('hideCompanion')}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-muted transition-colors hover:bg-bg hover:text-ink"
          >
            <EyeOff aria-hidden="true" className="size-4" />
          </button>
          <button
            ref={closeBtnRef}
            type="button"
            data-companion-close
            onClick={() => actor?.send({ type: 'CLOSE' })}
            aria-label={t('closeTour')}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-muted transition-colors hover:bg-bg hover:text-ink"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
      </div>

      <div aria-live="polite" data-companion-speech="" className="mt-3 space-y-1.5">
        {dialog === 'prompt' ? (
          <>
            <p className="text-sm font-medium leading-relaxed text-ink">{tour.greeting}</p>
            {routeHint ? (
              <p className="text-xs leading-relaxed text-muted">{routeHint}</p>
            ) : isNight ? (
              <p className="text-xs leading-relaxed text-muted">{tour.reactions.nightHint}</p>
            ) : null}
          </>
        ) : branch ? (
          <p className="text-sm font-medium leading-relaxed text-ink">{branch.reply}</p>
        ) : null}
      </div>

      {dialog === 'prompt' ? (
        <div className="mt-3.5 flex flex-col gap-2">
          {BRANCH_ORDER.map((id) => (
            <button
              key={id}
              type="button"
              data-tour-branch={id}
              onClick={() => {
                playCue('tap')
                actor?.send({ type: 'SELECT_BRANCH', branch: id })
              }}
              className="companion-branch-btn inline-flex min-h-11 w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2 text-start text-sm font-medium"
            >
              <span>{tour.branches[id].chipLabel}</span>
              <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-accent rtl:rotate-180" />
            </button>
          ))}

          {/* 009 "Ask me": the question goes to the FAQ search (`?q=`), which
              offers "ask Adham directly" (contact form, prefilled) when no
              answer fits. A real GET form, so it also works as plain HTML. */}
          <form
            role="search"
            method="get"
            action={`/${locale}/faq`}
            data-companion-ask=""
            onSubmit={(event) => {
              event.preventDefault()
              playCue('tap')
              const q = askQuery.trim().slice(0, MAX_FAQ_QUERY)
              actor?.send({ type: 'CLOSE' })
              router.push(q ? { pathname: '/faq', query: { q } } : '/faq')
            }}
            className="mt-1.5 border-t border-ink-line/15 pt-3"
          >
            <label htmlFor="companion-ask-input" className="block px-0.5 text-xs font-medium text-muted">
              {tour.reactions.askTeaser}
            </label>
            <div className="mt-1.5 flex items-center gap-1.5">
              <input
                id="companion-ask-input"
                name="q"
                type="search"
                value={askQuery}
                maxLength={MAX_FAQ_QUERY}
                onChange={(event) => setAskQuery(event.target.value)}
                placeholder={t('askPlaceholder')}
                autoComplete="off"
                enterKeyHint="search"
                className="min-h-11 min-w-0 flex-1 rounded-xl border border-ink-line/25 bg-bg px-3 text-sm text-ink placeholder:text-muted focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent [&::-webkit-search-cancel-button]:hidden"
              />
              <button
                type="submit"
                aria-label={t('askSubmit')}
                className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl bg-accent text-on-accent transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <ArrowRight aria-hidden="true" className="size-4 rtl:rotate-180" />
              </button>
            </div>
          </form>
        </div>
      ) : branch ? (
        <div className="mt-3.5 flex flex-col gap-2">
          <Link
            href={branch.primaryHref}
            onClick={() => actor?.send({ type: 'CLOSE' })}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-accent px-4 text-sm font-medium text-on-accent shadow-sm transition-transform duration-150 hover:-translate-y-0.5 hover:opacity-95"
          >
            <span>{branch.primaryLabel}</span>
            <ArrowRight aria-hidden="true" className="size-4 shrink-0 rtl:rotate-180" />
          </Link>
          <Link
            href={branch.secondaryHref}
            onClick={() => actor?.send({ type: 'CLOSE' })}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-full border border-ink-line/30 bg-bg px-4 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
          >
            {branch.secondaryLabel}
          </Link>
          <button
            type="button"
            data-tour-back
            onClick={() => actor?.send({ type: 'BACK' })}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-medium text-muted transition-colors hover:text-ink"
          >
            <ChevronLeft aria-hidden="true" className="size-3.5 rtl:rotate-180" />
            <span>{t('back')}</span>
          </button>
        </div>
      ) : null}

      {motionGate === 'static' ? (
        <p className="mt-2 border-t border-ink-line/10 pt-2 text-[11px] text-muted">
          {t('restingNote')}
        </p>
      ) : null}
    </div>
  )

  const renderSpriteImages = () => (
    <span ref={spriteBoxRef} dir="ltr" aria-hidden="true" className="mascot-sprite-box">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={(el) => {
          poseImgRefs.current.idle = el
        }}
        src={MASCOT_POSES.idle.src}
        alt=""
        width={MASCOT_POSES.idle.width}
        height={MASCOT_POSES.idle.height}
        decoding="async"
        draggable={false}
        data-companion-img="idle"
        className="mascot-pose-img"
        style={{ opacity: 1 }}
      />
      {livingDesktop
        ? EXTRA_POSES.map((id) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={id}
              ref={(el) => {
                poseImgRefs.current[id] = el
                if (el && el.complete && el.naturalWidth > 0 && !loadedPosesRef.current[id]) {
                  loadedPosesRef.current = { ...loadedPosesRef.current, [id]: true }
                  window.requestAnimationFrame(() => markPoseLoaded(id))
                }
              }}
              src={MASCOT_POSES[id].src}
              alt=""
              width={MASCOT_POSES[id].width}
              height={MASCOT_POSES[id].height}
              decoding="async"
              loading="eager"
              draggable={false}
              data-companion-img={id}
              onLoad={() => markPoseLoaded(id)}
              className="mascot-pose-img"
              style={{ opacity: 0 }}
            />
          ))
        : null}
      {showLaptopGlow ? <span className="mascot-laptop-glow" /> : null}
    </span>
  )

  // 007b living warp sprite: the Canvas-2D strip renderer replaces the `<img>`
  // stack on living desktop only; mobile / reduced-motion / save-data and the
  // context-unavailable fallback keep the plain `<img>` stack above.
  const renderSpriteWarp = () => (
    <span ref={spriteBoxRef} dir="ltr" aria-hidden="true" className="mascot-sprite-box">
      <MascotWarpCanvas
                  resting={away}
        ref={warpCanvasRef}
        onPoseLoaded={markPoseLoaded}
        onContextUnavailable={handleWarpContextUnavailable}
      />
      {showLaptopGlow ? <span className="mascot-laptop-glow" /> : null}
    </span>
  )

  // Living desktop mode: free 60fps physical viewport stage (`128×171px`)
  // Nothing until the actor (and its real gate) exists — see the seed above.
  if (!actor) return null

  if (livingDesktop) {
    return (
      <div
        dir="ltr"
        data-companion-dock=""
        data-companion-mode="living"
        data-companion-pose={activePose}
        data-companion-activity={activity}
        data-companion-act={act ?? undefined}
        data-focus-avoid={focusAvoid ? 'true' : 'false'}
        data-companion-away={away ? 'true' : 'false'}
        inert={away}
        className="mascot-stage print-hidden"
      >
        <div aria-hidden="true" className="mascot-particles">
          {PARTICLE_SLOTS.map((slot) => (
            <span
              key={slot}
              ref={(el) => {
                particleElsRef.current[slot] = el
              }}
              className="mascot-particle mascot-particle--dust"
              style={{ opacity: 0 }}
            />
          ))}
        </div>

        <div ref={shadowElRef} aria-hidden="true" className="mascot-shadow" />

        <div ref={actorElRef} className="mascot-actor">
          {bubbleShown ? (
            <div role="status" dir={dialogDir} data-mascot-bubble="" className="mascot-bubble">
              {bubbleShown}
            </div>
          ) : null}

          <button
            ref={triggerRef}
            type="button"
            data-companion-trigger
            aria-expanded={isDialogOpen}
            aria-controls={isDialogOpen ? 'companion-tour-dialog' : undefined}
            aria-label={t('openTour')}
            title={t('dragHint')}
            onPointerEnter={() => {
              hoverRef.current = true
            }}
            onPointerLeave={() => {
              hoverRef.current = false
            }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={() => {
              // The OS took the pointer mid-drag (pen, touch, alt-tab): let him
              // drop quietly from where he hangs instead of staying "grabbed"
              // in mid-air (review 2026-12-23). No throw, so no angry line.
              const d = dragRef.current
              dragRef.current = null
              if (!d?.dragging || !actor) return
              bodyRef.current.vx = 0
              bodyRef.current.vy = 0
              bodyRef.current.grounded = false
              wasThrownRef.current = false
              landHoldUntilRef.current = 0
              perchSettleUntilRef.current = 0
              perchRiseRef.current = null
              pendulumRef.current = createPendulum()
              perchesRef.current = scanVisiblePerches()
              actor.send({
                type: 'THROW',
                facing: actor.getSnapshot().context.facing,
                angryLine: getReaction('throwAngry'),
              })
              actor.send({ type: 'SET_BUBBLE', line: null })
            }}
            onContextMenu={(event) => {
              event.preventDefault()
              openQuickMenu()
            }}
            onDoubleClick={(event) => {
              event.preventDefault()
              openQuickMenu()
            }}
            onClick={(event) => {
              if (event.detail === 0) {
                if (dialog === 'closed') {
                  setDialogAnchor({
                    left: Math.max(
                      16,
                      Math.min(viewportWidth() - 352, Math.round(bodyRef.current.x - 168)),
                    ),
                    bottom: Math.max(
                      96,
                      Math.min(
                        window.innerHeight - 360,
                        Math.round(window.innerHeight - bodyRef.current.y + 158),
                      ),
                    ),
                  })
                  actor?.send({ type: 'OPEN' })
                } else {
                  actor?.send({ type: 'CLOSE' })
                }
              }
            }}
            className="mascot-trigger"
          >
            {useWarpCanvas ? renderSpriteWarp() : renderSpriteImages()}
          </button>
        </div>

        {menuPos && !isDialogOpen && !away ? (
          <div
            ref={menuRef}
            role="menu"
            aria-label={t('menuLabel')}
            dir={dialogDir}
            data-mascot-menu=""
            style={{
              left: `${menuPos.left}px`, // logical-css-ignore: physical viewport context menu beside mascot X
              top: `${menuPos.top}px`,
            }}
            className="mascot-menu"
          >
            <button type="button" role="menuitem" data-mascot-cmd="tour" onClick={() => runMenuAction('tour')} className="mascot-menu-item">
              <Compass aria-hidden="true" className="size-4 text-accent" />
              <span>{t('cmdTour')}</span>
            </button>
            <button type="button" role="menuitem" data-mascot-cmd="laptop" onClick={() => runMenuAction('laptop')} className="mascot-menu-item">
              <Laptop aria-hidden="true" className="size-4 text-accent" />
              <span>{t('cmdLaptop')}</span>
            </button>
            <button type="button" role="menuitem" data-mascot-cmd="coffee" onClick={() => runMenuAction('coffee')} className="mascot-menu-item">
              <Coffee aria-hidden="true" className="size-4 text-accent" />
              <span>{t('cmdCoffee')}</span>
            </button>
            <button type="button" role="menuitem" data-mascot-cmd="book" onClick={() => runMenuAction('book')} className="mascot-menu-item">
              <BookOpen aria-hidden="true" className="size-4 text-accent" />
              <span>{t('cmdBook')}</span>
            </button>
            <button type="button" role="menuitem" data-mascot-cmd="shades" onClick={() => runMenuAction('shades')} className="mascot-menu-item">
              <Sun aria-hidden="true" className="size-4 text-accent" />
              <span>{t('cmdShades')}</span>
            </button>
            <button type="button" role="menuitem" data-mascot-cmd="stretch" onClick={() => runMenuAction('stretch')} className="mascot-menu-item">
              <Sparkles aria-hidden="true" className="size-4 text-accent" />
              <span>{t('cmdStretch')}</span>
            </button>
            <button type="button" role="menuitem" data-mascot-cmd="surprise" onClick={() => runMenuAction('surprise')} className="mascot-menu-item">
              <Dices aria-hidden="true" className="size-4 text-accent" />
              <span>{t('cmdSurprise')}</span>
            </button>
            <button type="button" role="menuitem" data-mascot-cmd="hide" onClick={() => runMenuAction('hide')} className="mascot-menu-item border-t border-ink-line/15 mt-1 pt-2">
              <EyeOff aria-hidden="true" className="size-4 text-muted" />
              <span>{t('cmdHide')}</span>
            </button>
          </div>
        ) : null}

        {isDialogOpen
          ? renderDialog(
              dialogAnchor
                ? {
                    position: 'fixed',
                    left: `${dialogAnchor.left}px`, // logical-css-ignore: viewport clamped popover around physical mascot x
                    bottom: `${dialogAnchor.bottom}px`,
                    zIndex: 50,
                  }
                : undefined,
            )
          : null}
      </div>
    )
  }

  // Mobile (< 640px) or Reduced-Motion / Save-Data: calm stationary corner figure
  return (
    <aside
      ref={cornerDockRef}
      aria-label={t('dialogLabel')}
      data-companion-dock=""
      data-companion-mode="corner"
      data-companion-pose={activePose}
      data-companion-activity={activity}
      data-focus-avoid={focusAvoid ? 'true' : 'false'}
      data-companion-away={away ? 'true' : 'false'}
      inert={away}
      className="companion-dock print-hidden"
    >
      {isDialogOpen ? renderDialog() : null}

      <button
        ref={triggerRef}
        type="button"
        data-companion-trigger
        aria-expanded={isDialogOpen}
        aria-controls={isDialogOpen ? 'companion-tour-dialog' : undefined}
        aria-label={t('openTour')}
        onClick={() => actor?.send({ type: isDialogOpen ? 'CLOSE' : 'OPEN' })}
        className="mascot-corner-trigger"
      >
        {renderSpriteImages()}
      </button>
    </aside>
  )
}
