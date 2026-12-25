/**
 * "A Day in the Studio" — the browser half (specs/005-studio-immersion/studio-day.md §2).
 * Loaded only by StudioDayLoader, with a dynamic import after load + idle and
 * only when the gates pass, so none of this is on the critical path.
 *
 * - `startLenis`: the site's one smooth-scroll engine (docs/rnd/00-decisions.md §4),
 *   driven by the GSAP ticker so the page keeps ONE rAF loop.
 * - `startStage`: the desktop stage — the wide painting fixed behind the
 *   stations, revealed only inside the stations container (clip-path), with a
 *   camera that travels from station to station as their vistas scroll by,
 *   light plates cross-fading with the day, and the lamp flood at the door.
 *   It also drives the Home hero's hand-off (`createHeroHandoff`): as the
 *   page leaves the top, the hero's own camera glides from its framing onto
 *   the stage's camera, so hero → stations reads as one continuous shot.
 *
 * Only transform and opacity change while scrolling; layout is read once per
 * refresh (resize, fonts, content) and never inside a frame.
 */
import {
  LAMP_FOCAL,
  MONITOR_SCREEN,
  SPLIT_MIN_WIDTH,
  PAINTING,
  PLATES,
  PLATE_SIZES,
  STATIONS,
  DAY_SEQUENCE,
  NIGHT_SHIFT_SEQUENCE,
  availablePlates,
  baseZoom,
  cameraAt,
  clamp01,
  coverBox,
  dayProgress,
  heroHandoff,
  edgeFeather,
  farewellPose,
  EDGE_FEATHER,
  lampLevel,
  layerOpacities,
  moveWindowFor,
  plateMix,
  plateSrcSet,
  lerp,
  responsiveCameraPose,
  stationProgress,
  STATION_POSES,
  availablePoses,
  poseWeights,
  type CameraBox,
  type CameraPose,
  type MoveWindow,
  type PlateId,
  type StationId,
  type StationPose,
} from '@/lib/studio-day'

type Stop = () => void

async function loadGsap() {
  const [{ gsap }, { ScrollTrigger }] = await Promise.all([
    import('gsap'),
    import('gsap/ScrollTrigger'),
  ])
  gsap.registerPlugin(ScrollTrigger)
  return { gsap, ScrollTrigger }
}

/** GSAP's default lag smoothing, restored when Lenis goes away. */
const GSAP_LAG_THRESHOLD = 500
const GSAP_LAG_ADJUSTED = 33

export async function startLenis(): Promise<Stop> {
  const [{ default: Lenis }, { gsap, ScrollTrigger }] = await Promise.all([
    import('lenis'),
    loadGsap(),
  ])
  const lenis = new Lenis({
    autoRaf: false,
    // Long, soft glide (calm and cinematic, no overshoot): a lower lerp than
    // the 0.1 default, wheel only — touch and keyboard stay native.
    lerp: 0.085,
    smoothWheel: true,
    syncTouch: false,
    // Nested scrollers (menus, the About comic) keep their native scroll.
    allowNestedScroll: true,
    stopInertiaOnNavigate: true,
  })
  const update = () => ScrollTrigger.update()
  lenis.on('scroll', update)
  const tick = (time: number) => lenis.raf(time * 1000)
  gsap.ticker.add(tick)
  gsap.ticker.lagSmoothing(0)
  return () => {
    gsap.ticker.remove(tick)
    lenis.off('scroll', update)
    lenis.destroy()
    gsap.ticker.lagSmoothing(GSAP_LAG_THRESHOLD, GSAP_LAG_ADJUSTED)
  }
}

const isLampOn = () => {
  const root = document.documentElement
  const appearance = root.dataset.appearance
  if (appearance) return appearance === 'night'
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  node.className = className
  return node
}

/**
 * The wall and floor running on past one end of the painting: per plate, that
 * end's own columns stretched sideways (scripts/generate-wall-edges.py).
 */
function buildWall(plates: readonly PlateId[], side: 'left' | 'right') {
  const node = el('div', `studio-stage-wall studio-stage-wall-${side}`)
  const images = plates.map((id, i) => {
    const img = el('img', 'studio-stage-plate')
    img.dataset.plate = id
    img.alt = ''
    img.decoding = 'async'
    img.draggable = false
    img.src = `/studio/day/edge-${id}${side === 'left' ? '-left' : ''}.webp`
    img.style.opacity = i === 0 ? '1' : '0'
    node.appendChild(img)
    return img
  })
  return { node, images }
}

/**
 * Builds the stage inside `host` (an empty, absolutely positioned layer
 * covering the stations container) and drives it from scroll. Resolves to a
 * stop function that removes every trace (DOM, triggers, observers).
 */
export async function startStage(host: HTMLElement, route: readonly StationId[]): Promise<Stop> {
  const { gsap, ScrollTrigger } = await loadGsap()
  const container = host.closest<HTMLElement>('[data-studio-day]') ?? host.parentElement
  if (!container || route.length === 0) return () => {}

  const plates = availablePlates()
  const fullRoute: StationId[] = ['desk', ...route]
  let poses: CameraPose[] = fullRoute.map((id) => STATIONS[id])
  let maxZoom = Math.max(...poses.map((pose) => pose.zoom))

  // ---- DOM (decorative, never mirrored) ----------------------------------
  const view = el('div', 'studio-stage-view')
  view.dir = 'ltr'
  const camera = el('div', 'studio-stage-camera')
  camera.style.setProperty('--lx', String(LAMP_FOCAL.fx))
  camera.style.setProperty('--ly', String(LAMP_FOCAL.fy))
  const images = plates.map((id, i) => {
    const img = el('img', 'studio-stage-plate')
    img.alt = ''
    img.decoding = 'async'
    img.loading = i === 0 ? 'eager' : 'lazy'
    img.width = PAINTING.width
    img.height = PAINTING.height
    img.draggable = false
    img.srcset = plateSrcSet(id)
    img.sizes = PLATE_SIZES
    img.src = PLATES[id].src
    img.style.opacity = i === 0 ? '1' : '0'
    return img
  })
  // Past the painting's ends the wall and floor simply run on (buildWall).
  // Arabic stands Adham on the left, so the door station looks beyond the
  // right end; English looks beyond the left one at the desk.
  const wall = buildWall(plates, 'right')
  const wallLeft = buildWall(plates, 'left')
  const night = el('div', 'studio-stage-night')
  const lamp = el('div', 'studio-stage-lamp')
  // Adham through the day (feature 006): one painted pose per station on
  // this page, in room order. The camera decides which one shows
  // (poseWeights); the desk pose is the hero's, so the two pictures match.
  // Non-desk pose assets defer until the first scroll so the first view
  // fetches only the hero figure (FR-011 / SC-002).
  const poseIds = availablePoses().filter((id) => fullRoute.includes(id))
  let posesLive: StationId[] = [...poseIds]
  const figures = new Map<StationId, HTMLElement>()
  for (const id of poseIds) {
    const layer = buildFigure(STATION_POSES[id], id !== 'desk')
    layer.style.opacity = '0'
    figures.set(id, layer)
  }
  // appendChild, not append(): the Workers types merge an HTMLRewriter
  // `Element.append` overload into the DOM one.
  // His monitor shows the project being read (createProjectScreen).
  const screen = createProjectScreen(container)
  for (const node of [...images, wall.node, wallLeft.node, ...(screen ? [screen.node] : []), night, lamp, ...figures.values()])
    camera.appendChild(node)
  view.appendChild(camera)
  // The hero's paper scrim, mirrored here while the hero hands off.
  const stageScrim = el('div', 'hero-scrim studio-stage-scrim')
  stageScrim.style.opacity = '0'
  view.appendChild(stageScrim)
  // A paper feather over the painting's left edge while it is in view.
  const edgeLeft = el('div', 'studio-edge studio-edge-left')
  view.appendChild(edgeLeft)
  host.appendChild(view)

  // ---- Geometry (read once per refresh) ----------------------------------
  let fw = 1
  let fh = 1
  let baseW = 1
  let windows: MoveWindow[] = []
  let fadeEnd = 1
  // The hero still shows the top of the room while the first station
  // settles, so it carries that station's pose too (same weight as here).
  const firstPose = fullRoute[1] && poseIds.includes(fullRoute[1]) ? STATION_POSES[fullRoute[1]] : undefined
  const hero = createHeroHandoff(plates, firstPose)

  const measure = () => {
    fw = view.clientWidth || window.innerWidth
    fh = view.clientHeight || window.innerHeight
    const dir = document.documentElement.dir === 'rtl' ? 'rtl' : 'ltr'
    poses = fullRoute.map((id) => responsiveCameraPose(STATIONS[id], fw, fh, dir))
    maxZoom = Math.max(...poses.map((pose) => pose.zoom))
    const bz = baseZoom(PAINTING.width, PAINTING.height, fw, fh, maxZoom)
    const base = coverBox(PAINTING.width, PAINTING.height, fw, fh, bz, 0.5, 0.5)
    baseW = base.w
    camera.style.width = `${base.w}px`
    camera.style.height = `${base.h}px`
    // The room runs on under the footer: its links stand on the painted floor.
    const tail =
      document.body.getBoundingClientRect().bottom - container.getBoundingClientRect().bottom
    host.style.setProperty('--stage-tail', `${Math.max(0, Math.ceil(tail))}px`)
    const scrollY = window.scrollY
    screen?.measure(scrollY)
    windows = route.map((id) => {
      const vista = container.querySelector<HTMLElement>(`[data-station-vista="${id}"]`)
      if (!vista) return { start: Number.POSITIVE_INFINITY, end: Number.POSITIVE_INFINITY }
      const rect = vista.getBoundingClientRect()
      return moveWindowFor(rect.top + scrollY, rect.height, fh)
    })
    // Stacked layout: from the door to the end of the page the camera steps
    // closer, so he sees the visitor off instead of leaving bare wall.
    const lastVista = container.querySelector<HTMLElement>('[data-station-vista="door"]')
    const arrived = windows[windows.length - 1]?.end ?? 0
    const pageEnd = document.body.getBoundingClientRect().bottom + scrollY - fh
    if (lastVista && route[route.length - 1] === 'door' && pageEnd > arrived) {
      const band = lastVista.getBoundingClientRect()
      const shift = scrollY - pageEnd
      const farewell = farewellPose(fw, fh, band.top + shift, band.bottom + shift)
      if (farewell) {
        poses.push(farewell)
        windows.push({ start: arrived, end: pageEnd })
      }
    }
    // The painting fades in with the first scroll only: at the top of the
    // page it is fully transparent, so it never competes with the hero's
    // LCP plate — and its paint lands after the first input. With the desktop
    // hero handing off, it is opaque by the time the seam can show.
    hero?.measure()
    fadeEnd = hero && fw >= SPLIT_MIN_WIDTH ? 1 : Math.max(1, (windows[0]?.end ?? fh) * 0.8)
  }

  // ---- Frame (transform + opacity only) ----------------------------------
  const last: Record<string, string> = {}
  // Feature 007: publish whether the big painted Adham is visible, so the small
  // companion steps away (decisions §3). Written only when it flips.
  let stageActive = true
  let figureShown = false
  const publishFigure = (shown: boolean) => {
    if (shown === figureShown) return
    figureShown = shown
    document.documentElement.dataset.studioFigure = shown ? 'on' : 'off'
  }
  const write = (node: HTMLElement, key: string, prop: 'opacity' | 'transform', value: string) => {
    if (last[key] === value) return
    last[key] = value
    node.style[prop] = value
  }

  // On a slow connection a pose can still be on its way when its station
  // arrives: whoever stands in the room stays until the next one can paint.
  const posesReady = new Set<StationId>(['desk'])
  let standing: StationId = 'desk'
  const holdPose = (weights: Partial<Record<StationId, number>>) => {
    const next = fullRoute.find((id) => weights[id] === 1)
    if (next === undefined) return weights
    if (posesReady.has(next)) standing = next
    return next === standing ? weights : { ...weights, [next]: 0, [standing]: 1 }
  }

  let posesHydrated = false
  const hydratePoses = () => {
    if (posesHydrated) return
    posesHydrated = true
    screen?.hydrate()
    for (const [id, layer] of [...figures.entries()]) {
      if (id === 'desk') continue
      hydrateFigure(
        layer,
        STATION_POSES[id],
        () => {
          posesLive = posesLive.filter((live) => live !== id)
          layer.remove()
          figures.delete(id)
          render(proxy.q)
        },
        () => {
          posesReady.add(id)
          render(proxy.q)
        },
      )
    }
    hero?.hydrateNext()
  }

  const render = (q: number) => {
    // At scrollY === 0 the stage view is transparent (opacity: 0), so even when
    // a tall mobile viewport puts station 1 inside windows[0].start (q > 0), keep
    // non-desk poses unrequested until the visitor actually scrolls (FR-011).
    if (window.scrollY > 0) hydratePoses()
    const pose = cameraAt(q, poses)
    let box = coverBox(
      PAINTING.width,
      PAINTING.height,
      fw,
      fh,
      pose.zoom,
      pose.fx,
      pose.fy,
      fw >= SPLIT_MIN_WIDTH,
    )

    const lampOn = isLampOn()
    const mix = plateMix(
      dayProgress(q, route.length),
      lampOn ? NIGHT_SHIFT_SEQUENCE : DAY_SEQUENCE,
      plates,
    )
    let weights = mix.weights
    let level = lampLevel(q, fullRoute, lampOn)
    // The visitor's "Ambient motion" switch off = Adham rests (feature 005 behaviour).
    const resting = document.documentElement.dataset.ambientPaused === 'true'
    const figureWeights = holdPose(poseWeights(q, fullRoute, posesLive, resting))
    let presence = figureWeights.desk ?? 0

    // During the hero hand-off both pictures show the SAME blended shot (the
    // hero's framing gliding onto the stage camera), so the hero's bottom
    // edge never shows a seam as it scrolls up over the stage.
    const shot = hero?.render(
      { box, weights, lamp: level, presence, poses: figureWeights },
      lampOn,
    )
    let scrim = 0
    if (shot) {
      box = shot.box
      weights = shot.weights
      level = shot.lamp
      presence = shot.presence
      scrim = shot.scrim
    }

    const scale = box.w / baseW
    write(
      camera,
      'camera',
      'transform',
      `translate3d(${box.x.toFixed(2)}px,${box.y.toFixed(2)}px,0) scale(${scale.toFixed(5)})`,
    )
    const opacities = layerOpacities(plates, weights)
    images.forEach((img, i) =>
      write(img, `plate-${i}`, 'opacity', (opacities[plates[i]] ?? 0).toFixed(3)),
    )
    for (const [side, strip] of [['r', wall], ['l', wallLeft]] as const) {
      strip.images.forEach((img, i) =>
        write(img, `wall-${side}-${i}`, 'opacity', (opacities[plates[i]] ?? 0).toFixed(3)),
      )
    }
    // The hero ends its painting in paper; the wall comes up as that paper
    // (its scrim) leaves, and the hero draws the same (createHeroHandoff).
    write(wallLeft.node, 'wall-l', 'opacity', (1 - scrim).toFixed(3))
    write(night, 'night', 'opacity', mix.overlay.toFixed(3))
    write(lamp, 'lamp-o', 'opacity', (level * 0.85).toFixed(3))
    write(
      lamp,
      'lamp-t',
      'transform',
      `translate(-50%,-50%) scale(${(0.18 + 0.82 * level).toFixed(4)})`,
    )
    for (const [id, layer] of figures) {
      showFigure(layer, id === 'desk' ? presence : (figureWeights[id] ?? 0))
    }
    // The code on the hero's monitor leaves first; the project comes up once
    // the camera has arrived.
    screen?.render(window.scrollY + fh / 2, q >= SCREEN_ON)
    write(stageScrim, 'scrim', 'opacity', scrim.toFixed(3))
    const edges = edgeFeather(box, fw)
    write(edgeLeft, 'edge-l-o', 'opacity', (edges.left * scrim).toFixed(3))
    write(edgeLeft, 'edge-l-t', 'transform', `translate3d(${(box.x - 1).toFixed(2)}px,0,0)`)

    const viewOpacity = clamp01(window.scrollY / fadeEnd)
    write(view, 'view', 'opacity', viewOpacity.toFixed(3))

    let strongest = presence
    for (const [id] of figures) if (id !== 'desk') strongest = Math.max(strongest, figureWeights[id] ?? 0)
    publishFigure(stageActive && viewOpacity * strongest > FIGURE_SHOWN_THRESHOLD)
  }

  // ---- Scroll wiring -------------------------------------------------------
  const proxy = { q: 0 }
  const follow = gsap.quickTo(proxy, 'q', {
    duration: 0.7,
    ease: 'power2.out',
    onUpdate: () => render(proxy.q),
  })
  const target = () => stationProgress(window.scrollY, windows)
  const update = () => {
    // With Lenis the scroll itself already glides: follow it 1:1. Without it
    // (coarse/other pointers) native wheel steps get a short glide here.
    if (document.documentElement.classList.contains('lenis')) {
      follow.tween.pause()
      proxy.q = target()
      render(proxy.q)
    } else {
      follow(target())
    }
  }

  measure()
  proxy.q = target()
  render(proxy.q)

  const trigger = ScrollTrigger.create({
    trigger: container,
    start: 'top bottom',
    end: 'bottom top',
    onUpdate: update,
    onRefresh: () => {
      measure()
      proxy.q = target()
      render(proxy.q)
    },
    // Off-screen: the stage leaves the compositor entirely.
    onToggle: (self) => {
      view.style.visibility = self.isActive ? 'visible' : 'hidden'
      stageActive = self.isActive
      if (!self.isActive) publishFigure(false)
    },
  })
  view.style.visibility = trigger.isActive ? 'visible' : 'hidden'
  stageActive = trigger.isActive
  if (!stageActive) publishFigure(false)

  // Theme flips re-light the room at once (night shift ⇄ day); the
  // "Ambient motion" switch sends Adham to rest or calls him back at once.
  const themeObserver = new MutationObserver(() => render(proxy.q))
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-appearance', 'data-ambient-paused'],
  })

  // Late layout (web fonts, images above) moves the vistas: re-measure.
  let refreshTimer: number | undefined
  const resizeObserver = new ResizeObserver(() => {
    window.clearTimeout(refreshTimer)
    refreshTimer = window.setTimeout(() => ScrollTrigger.refresh(), 150)
  })
  resizeObserver.observe(container)

  // Mark the page live once the first plate can paint (sheets + windows switch on).
  let stopped = false
  const first = images[0]
  const markLive = () => {
    if (!stopped) document.documentElement.dataset.studioStage = 'live'
  }
  if (first) first.decode().then(markLive, markLive)
  else markLive()

  return () => {
    stopped = true
    trigger.kill()
    follow.tween.kill()
    themeObserver.disconnect()
    resizeObserver.disconnect()
    window.clearTimeout(refreshTimer)
    hero?.stop()
    host.style.removeProperty('--stage-tail')
    view.remove()
    delete document.documentElement.dataset.studioFigure
  }
}

/** Below this (view opacity × strongest pose weight) the big figure counts as gone. */
const FIGURE_SHOWN_THRESHOLD = 0.08

/** Station progress from which the monitor shows the projects. */
const SCREEN_ON = 0.9

/** Shows or hides a figure layer; the timed dissolve is CSS (`[data-shown]`). */
function showFigure(node: HTMLElement, weight: number): void {
  const shown = weight >= 0.5 ? '1' : '0'
  if (node.dataset.shown === shown) return
  node.dataset.shown = shown
  node.style.opacity = shown
}

/**
 * The painted monitor on his desk shows the featured project in the middle of
 * the viewport: the same covers the page lists (`[data-project-cover]`), laid
 * over MONITOR_SCREEN. Decorative — the page beside it carries the content.
 * Null when no project on the page has a cover.
 */
function createProjectScreen(container: HTMLElement) {
  const covers = Array.from(container.querySelectorAll<HTMLImageElement>('img[data-project-cover]'))
  if (covers.length === 0) return null
  const node = el('div', 'studio-stage-screen')
  node.style.setProperty('--scr-x', String(MONITOR_SCREEN.x))
  node.style.setProperty('--scr-y', String(MONITOR_SCREEN.y))
  node.style.setProperty('--scr-w', String(MONITOR_SCREEN.w))
  node.style.setProperty('--scr-h', String(MONITOR_SCREEN.h))
  let centres: number[] = []
  let frames: HTMLImageElement[] = []
  let shown = -1
  return {
    node,
    measure(scrollY: number) {
      centres = covers.map((cover) => {
        const rect = cover.getBoundingClientRect()
        return rect.top + scrollY + rect.height / 2
      })
    },
    hydrate() {
      if (frames.length) return
      frames = covers.map((cover) => {
        const img = el('img', 'studio-stage-screen-cover')
        img.alt = ''
        img.decoding = 'async'
        img.draggable = false
        img.src = cover.currentSrc || cover.src
        node.appendChild(img)
        return img
      })
    },
    render(middle: number, on: boolean) {
      let next = -1
      if (on && frames.length) {
        next = 0
        for (let i = 1; i < centres.length; i++) {
          if (Math.abs(centres[i] - middle) < Math.abs(centres[next] - middle)) next = i
        }
      }
      if (next === shown) return
      shown = next
      node.dataset.on = next >= 0 ? '1' : '0'
      frames.forEach((img, i) => {
        img.dataset.on = i === next ? '1' : '0'
      })
    },
  }
}

/** Adham's figure for the stage camera — same markup and classes as StudioFigure (StudioHeroArt.tsx). */
function buildFigure(pose: StationPose = STATION_POSES.desk, defer = false): HTMLElement {
  const figure = el('div', 'studio-figure')
  figure.dataset.figure = ''
  figure.dataset.pose = pose.station
  const { box } = pose
  figure.style.setProperty('--fig-x', String(box.x))
  figure.style.setProperty('--fig-y', String(box.y))
  figure.style.setProperty('--fig-w', String(box.w))
  figure.style.setProperty('--fig-h', String(box.h))
  const shadow = el('span', 'studio-figure-shadow')
  const warm = el('span', 'studio-figure-light studio-figure-warm')
  const shade = el('span', 'studio-figure-light studio-figure-shade')
  for (const node of [shadow, warm, shade]) figure.appendChild(node)
  if (!defer) hydrateFigure(figure, pose)
  return figure
}

/**
 * Creates a fresh eager pose `<img>` and attaches its night-light masks once the
 * visitor scrolls (FR-011). Inserting `<img>` with `src` already set avoids a
 * Blink compositor bug where assigning `src` later onto an initially empty
 * `loading="lazy"` element can keep the decoded bitmap unpainted.
 */
function hydrateFigure(
  layer: HTMLElement,
  pose: StationPose,
  onError?: () => void,
  onReady?: () => void,
): void {
  if (layer.dataset.poseLoaded === '1') return
  layer.dataset.poseLoaded = '1'
  const img = el('img', 'studio-figure-img')
  img.alt = ''
  img.decoding = 'async'
  img.width = pose.width
  img.height = pose.height
  img.draggable = false
  if (onError) img.addEventListener('error', onError, { once: true })
  if (onReady) img.addEventListener('load', onReady, { once: true })
  img.src = pose.src
  layer.insertBefore(img, layer.querySelector('.studio-figure-light'))
  const mask = `url(${pose.src})`
  for (const light of layer.querySelectorAll<HTMLElement>('.studio-figure-light')) {
    light.style.setProperty('mask-image', mask)
    light.style.setProperty('-webkit-mask-image', mask)
  }
}

/** The hero's plates the hand-off blends, bottom → top (noon is added here). */
const HERO_ORDER: readonly PlateId[] = ['morning', 'noon', 'dusk', 'night']

type Shot = {
  /** Camera box in viewport px. */
  box: CameraBox
  weights: Partial<Record<PlateId, number>>
  lamp: number
  presence: number
  /** Pose weights of the stage (feature 006), so the hero shows the same Adham. */
  poses?: Partial<Record<StationId, number>>
}

type HeroHandoff = {
  /** Re-reads the hero geometry (once per refresh, never inside a frame). */
  measure(): void
  /** Populates the first station's pose image once the visitor starts scrolling. */
  hydrateNext(): void
  /**
   * One frame: blends the hero's own framing with the stage's `shot` by the
   * hand-off weight, writes it onto the hero, and returns it for the stage
   * to draw too (null at the top of the page: the CSS framing rules).
   */
  render(shot: Shot, lampOn: boolean): (Shot & { scrim: number }) | null
  stop(): void
}

/**
 * The hero → stage hand-off (StudioHero, "the studio wakes up"). Over the
 * first ~45 % of the hero's height of scroll, the camera glides (calm ease)
 * from the hero's own framing (which scrolls with the page) onto the stage
 * camera (fixed to the viewport). The hero AND the stage draw that same
 * blended shot — light, lamp and Adham included — so the hero's bottom edge
 * passes over the stage without a seam, and from then on the stage simply
 * continues to the first station. Meanwhile the copy lifts and fades and the
 * opening-shot details (sun beam, code, steam, paper scrim) fade out. At the
 * top of the page nothing is touched: the CSS framing rules. Transform and
 * opacity only.
 */
function createHeroHandoff(
  plates: readonly PlateId[],
  nextPose?: StationPose,
): HeroHandoff | null {
  const root = document.querySelector<HTMLElement>('[data-studio-hero]')
  const frame = root?.querySelector<HTMLElement>('[data-hero-frame]')
  const rig = root?.querySelector<HTMLElement>('[data-hero-rig]')
  const camera = root?.querySelector<HTMLElement>('[data-hero-camera]')
  const room = camera?.querySelector<HTMLElement>('[data-depth="room"]')
  if (!root || !frame || !rig || !camera || !room) return null
  const lamp = root.querySelector<HTMLElement>('[data-hero-lamp]')
  const figure = root.querySelector<HTMLElement>('[data-depth="figure"]')
  const details = root.querySelector<HTMLElement>('[data-hero-details]')
  const scrimEl = root.querySelector<HTMLElement>('[data-hero-scrim]')
  const copy = root.querySelector<HTMLElement>('[data-hero-copy]')
  const edgeLeft = root.querySelector<HTMLElement>('[data-hero-edge="left"]')
  const edgeRight = root.querySelector<HTMLElement>('[data-hero-edge="right"]')

  // The stage's noon plate joins the hero (it is already loading for the stage).
  const plateEls = new Map<PlateId, HTMLElement>()
  for (const img of camera.querySelectorAll<HTMLElement>('img.hero-plate')) {
    plateEls.set(img.dataset.plate as PlateId, img)
  }
  let addedNoon: HTMLImageElement | null = null
  if (!plateEls.has('noon') && plates.includes('noon')) {
    addedNoon = el('img', 'hero-plate')
    addedNoon.dataset.plate = 'noon'
    addedNoon.alt = ''
    addedNoon.decoding = 'async'
    addedNoon.width = PAINTING.width
    addedNoon.height = PAINTING.height
    addedNoon.draggable = false
    addedNoon.src = PLATES.noon.src
    const morning = plateEls.get('morning')
    // insertBefore, not after(): the Workers types merge HTMLRewriter overloads into the DOM ones.
    if (morning) morning.parentNode?.insertBefore(addedNoon, morning.nextSibling)
    else room.insertBefore(addedNoon, room.firstChild)
    plateEls.set('noon', addedNoon)
  }

  // The wall past the painting's left end, as on the stage: hidden while the
  // page rests at the top, so the opening shot keeps its paper margin.
  const wallLeft = buildWall([...plateEls.keys()], 'left')
  wallLeft.node.style.opacity = '0'
  room.appendChild(wallLeft.node)

  let frameDocTop = 0
  let frameLeft = 0
  let base = { x: 0, y: 0, w: 1, h: 1 }
  let span = 1
  let active = false
  const last = new Map<HTMLElement, string>()
  const set = (node: HTMLElement | null | undefined, prop: 'opacity' | 'transform', value: string) => {
    if (!node) return
    const key = `${prop}:${value}`
    if (last.get(node) === key && node.style[prop] === value) return
    last.set(node, key)
    node.style[prop] = value
  }
  // The first station's pose, waiting in the hero's room until the hand-off
  // shows it (kept out of `touched`: its resting state is hidden, not CSS).
  let nextWrap: HTMLElement | null = null
  let nextLayer: HTMLElement | null = null
  if (nextPose) {
    nextWrap = el('div', 'hero-depth')
    nextWrap.dataset.depth = 'pose'
    nextLayer = buildFigure(nextPose, true)
    nextLayer.style.opacity = '0'
    nextWrap.appendChild(nextLayer)
    camera.appendChild(nextWrap)
  }
  const touched = () => [
    rig,
    lamp,
    figure,
    details,
    scrimEl,
    copy,
    edgeLeft,
    edgeRight,
    ...plateEls.values(),
  ]

  const reset = () => {
    for (const node of touched()) {
      if (!node) continue
      node.style.removeProperty('opacity')
      node.style.removeProperty('transform')
    }
    wallLeft.node.style.opacity = '0'
    if (figure) delete figure.dataset.shown
    if (nextLayer) showFigure(nextLayer, 0)
    last.clear()
    delete root.dataset.heroHandoff
    active = false
  }

  return {
    measure() {
      const rect = frame.getBoundingClientRect()
      frameDocTop = rect.top + window.scrollY
      frameLeft = rect.left
      const [tx = '0', ty = '0'] = getComputedStyle(camera).translate.split(' ')
      base = {
        x: parseFloat(tx) || 0,
        y: parseFloat(ty) || 0,
        w: camera.offsetWidth || 1,
        h: camera.offsetHeight || 1,
      }
      span = Math.max(1, root.offsetHeight * 0.45)
    },
    hydrateNext() {
      if (nextLayer && nextPose) hydrateFigure(nextLayer, nextPose)
    },
    render(stage, lampOn) {
      if (window.innerWidth < SPLIT_MIN_WIDTH) {
        if (active) reset()
        return null
      }
      const scroll = window.scrollY
      const h = heroHandoff(scroll, span)
      if (h <= 0) {
        if (active) reset()
        return null
      }
      if (!active) {
        active = true
        root.dataset.heroHandoff = ''
        // Scrolling ends the intro (StudioHeroLive): the CSS keyframes step
        // aside so these inline values are what shows.
        root.dataset.heroIntro = 'done'
      }

      // Camera: the hero's own box (it scrolls with the page) glides onto the
      // stage's box (fixed to the viewport); both in viewport px.
      const frameTop = frameDocTop - scroll
      const box: CameraBox = {
        x: lerp(base.x + frameLeft, stage.box.x, h),
        y: lerp(base.y + frameTop, stage.box.y, h),
        w: lerp(base.w, stage.box.w, h),
        h: lerp(base.h, stage.box.h, h),
      }
      // The painting never lifts off the bottom of the viewport: from the
      // first pixels of scroll its lower edge holds (a slower, parallax-like
      // drift) instead of uncovering the page under the room.
      box.y = Math.min(0, Math.max(box.y, window.innerHeight - box.h))
      const k = box.w / base.w
      set(
        rig,
        'transform',
        `translate3d(${(box.x - frameLeft - base.x * k).toFixed(2)}px,${(box.y - frameTop - base.y * k).toFixed(2)}px,0) scale(${k.toFixed(5)})`,
      )

      // Light: the hero's settled plate blends into the stage's mix.
      const settled: Partial<Record<PlateId, number>> = lampOn ? { night: 1 } : { morning: 1 }
      const weights: Partial<Record<PlateId, number>> = {}
      for (const [id, weight] of Object.entries(stage.weights) as [PlateId, number][]) {
        // Golden never shows this early; fold it into noon if it ever does.
        const into: PlateId = plateEls.has(id) ? id : 'noon'
        weights[into] = (weights[into] ?? 0) + weight * h
      }
      for (const [id, weight] of Object.entries(settled) as [PlateId, number][]) {
        weights[id] = (weights[id] ?? 0) + weight * (1 - h)
      }
      const order = HERO_ORDER.filter((id) => plateEls.has(id))
      const opacities = layerOpacities(order, weights)
      for (const id of order) set(plateEls.get(id), 'opacity', opacities[id].toFixed(3))
      for (const img of wallLeft.images) {
        set(img, 'opacity', (opacities[img.dataset.plate as PlateId] ?? 0).toFixed(3))
      }
      set(wallLeft.node, 'opacity', h.toFixed(3))

      const level = lerp(lampOn ? 1 : 0, stage.lamp, h)
      set(lamp, 'opacity', (level * 0.85).toFixed(3))
      set(lamp, 'transform', `translate(-50%,-50%) scale(${(0.18 + 0.82 * level).toFixed(4)})`)
      const presence = stage.presence
      if (figure) showFigure(figure, presence)
      if (nextLayer && nextPose) showFigure(nextLayer, stage.poses?.[nextPose.station] ?? 0)

      // The opening shot's own layers leave; the copy lifts away.
      const scrim = 1 - h
      set(details, 'opacity', (1 - h).toFixed(3))
      set(scrimEl, 'opacity', scrim.toFixed(3))
      set(copy, 'opacity', clamp01(1 - h * 1.25).toFixed(3))
      set(copy, 'transform', `translate3d(0,${(-48 * h).toFixed(1)}px,0)`)

      // Soften the painting's side edges while they are inside the frame
      // (the stage draws the same feathers, in viewport px).
      const edges = edgeFeather(box, window.innerWidth)
      const frameX = box.x - frameLeft
      set(edgeLeft, 'opacity', (edges.left * (1 - h)).toFixed(3))
      set(edgeLeft, 'transform', `translate3d(${frameX.toFixed(2)}px,0,0)`)
      set(edgeRight, 'opacity', edges.right.toFixed(3))
      set(
        edgeRight,
        'transform',
        `translate3d(${(frameX + box.w - EDGE_FEATHER).toFixed(2)}px,0,0)`,
      )
      return { box, weights, lamp: level, presence, scrim }
    },
    stop() {
      reset()
      addedNoon?.remove()
      wallLeft.node.remove()
      nextWrap?.remove()
    },
  }
}
