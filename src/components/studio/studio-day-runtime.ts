/**
 * "Into the Painting" — the browser half of the Home scene
 * (specs/010-into-the-painting; the pure half is src/lib/studio-scene.ts).
 * Loaded only by StudioDayLoader, with a dynamic import after load + idle and
 * only when the gates pass, so none of this is on the critical path.
 *
 * - `startLenis`: the site's one smooth-scroll engine (docs/rnd/00-decisions.md §4),
 *   driven by the GSAP ticker so the page keeps ONE rAF loop.
 * - `startStage`: takes over the camera of the server-rendered scene
 *   (StudioScene). It carries the visitor from the street through the window
 *   to Adham, then from station to station as their vistas scroll by, and
 *   moves the light, the shadows, his poses and the snow.
 *
 * Only transform and opacity change while scrolling; layout is read once per
 * refresh (resize, fonts, content) and never inside a frame.
 */
import {
  SPLIT_FRAMING,
  SPLIT_MIN_WIDTH,
  STATIONS,
  STATION_POSES,
  DAY_SEQUENCE,
  NIGHT_SHIFT_SEQUENCE,
  availablePoses,
  clamp01,
  dayProgress,
  farewellPose,
  lampLevel,
  lerp,
  moveWindowFor,
  plateMix,
  poseWeights,
  responsiveCameraPose,
  stationProgress,
  type MoveWindow,
  type StationId,
} from '@/lib/studio-day'
import {
  FIGURE_Z,
  LAMP,
  LENS,
  STREET_Z,
  WINDOW,
  dawnLevel,
  entryCamera,
  figurePlate,
  figureX,
  project,
  sashOpening,
  sceneCameraAt,
  stationCamera,
  wallTransform,
  welcomeCamera,
  type Point3,
} from '@/lib/studio-scene'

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

/** Below this the big figure counts as gone. */
const FIGURE_SHOWN_THRESHOLD = 0.08
/** Station progress from which the monitor shows the projects. */
const SCREEN_ON = 0.9
/** The pointer swings the camera this far (world units), so near things pass in front of far ones. */
const SWING = { x: 95, y: 42 }
const FLAKES = 240

/**
 * Drives the scene inside `host` (StudioScene's markup) from scroll. Resolves
 * to a stop function that puts the server's opening frame back.
 */
export async function startStage(host: HTMLElement, route: readonly StationId[]): Promise<Stop> {
  const { gsap, ScrollTrigger } = await loadGsap()
  const film = host.parentElement
  const view = host.querySelector<HTMLElement>('[data-scene]')
  const room = host.querySelector<HTMLElement>('[data-scene-room]')
  if (!film || !view || !room || route.length === 0) return () => {}

  const root = document.documentElement
  const find = (selector: string) => host.querySelector<HTMLElement>(selector)
  const worlds = Array.from(host.querySelectorAll<HTMLElement>('[data-scene-world]'))
  const roomStage = find('[data-scene-stage="room"]')
  const street = find('[data-scene-stage="street"]')
  const sashes = Array.from(host.querySelectorAll<HTMLElement>('.scene-sash'))
  const lights = {
    dawn: find('[data-light="dawn"]'),
    golden: find('[data-light="golden"]'),
    dusk: find('[data-light="dusk"]'),
    night: find('[data-light="night"]'),
    lamp: find('[data-light="lamp"]'),
    glow: find('[data-light="glow"]'),
  }
  const copy = film.querySelector<HTMLElement>('[data-hero-copy]')
  const welcome = film.querySelector<HTMLElement>('[data-hero-welcome]')
  const deskFigure = find('[data-pose="desk"]')

  // ---- Adham through the day (feature 006): one painted pose per station.
  // The other poses load with the first scroll, so the first view fetches
  // only the one behind the window (FR-011 / SC-002).
  const fullRoute: StationId[] = ['desk', ...route]
  const poseIds = availablePoses().filter((id) => fullRoute.includes(id))
  let posesLive: StationId[] = [...poseIds]
  const figures = new Map<StationId, HTMLElement>()
  if (deskFigure) figures.set('desk', deskFigure)
  for (const id of poseIds) {
    if (id === 'desk') continue
    const layer = buildFigure(id)
    figures.set(id, layer)
    room.appendChild(layer)
  }
  const screen = createProjectScreen(film, find('[data-scene-screen]'))
  const shadows = Array.from(host.querySelectorAll<HTMLElement>('[data-shadow]')).map((node) => ({
    node,
    id: node.dataset.shadow ?? '',
    z: Number(node.dataset.depthZ) || 0,
    x: num(node, '--x'),
    y: num(node, '--y'),
    w: num(node, '--w'),
  }))
  const foot = find('[data-plate="foot-figure"]')
  const snow = createSnow(find('[data-scene-snow]') as HTMLCanvasElement | null)

  // ---- Geometry (read once per refresh) ----------------------------------
  let fw = 1
  let fh = 1
  let unit = 1
  let lens = LENS
  let start: Point3 = { x: WINDOW.x, y: WINDOW.y, z: STREET_Z + 2300 }
  let cameras: Point3[] = [start]
  /** Window 0 is the entry, window i the move to station i. */
  let windows: MoveWindow[] = []

  const measure = () => {
    fw = view.clientWidth || window.innerWidth
    fh = view.clientHeight || window.innerHeight
    const styles = getComputedStyle(view)
    // `--u` in px: the perspective of a stage is LENS × --u.
    const perspective = roomStage ? parseFloat(getComputedStyle(roomStage).perspective) : NaN
    lens = perspective > 0 ? perspective : LENS * Math.max(fh / 900, fw / 1600)
    unit = lens / LENS
    const from = (name: string, fallback: number) => parseFloat(styles.getPropertyValue(name)) || fallback
    start = {
      x: from('--cam-x', WINDOW.x),
      y: from('--cam-y', WINDOW.y),
      z: from('--cam-z', STREET_Z + 2300),
    }
    const dir = root.dir === 'rtl' ? 'rtl' : 'ltr'
    const framing = (id: StationId) => responsiveCameraPose(STATIONS[id], fw, fh, dir)
    const side = dir === 'rtl' ? 1 - SPLIT_FRAMING.anchorLtr : SPLIT_FRAMING.anchorLtr
    cameras = [
      welcomeCamera(framing('desk'), fw >= SPLIT_MIN_WIDTH ? side : 0.5, fw, fh, lens),
      ...route.map((id) => stationCamera(id, framing(id), fw, fh, lens)),
    ]
    // The room runs on under the footer: its links stand on the painted floor.
    const bottom = document.body.getBoundingClientRect().bottom
    const tail = bottom - film.getBoundingClientRect().bottom
    host.style.setProperty('--stage-tail', `${Math.max(0, Math.ceil(tail))}px`)
    const scrollY = window.scrollY
    screen?.measure(scrollY)

    const hello = welcome?.getBoundingClientRect()
    const entryEnd = hello ? hello.top + scrollY + hello.height / 2 - fh / 2 : fh
    windows = [{ start: 0, end: Math.max(1, entryEnd) }]
    for (const id of route) {
      const vista = film.querySelector<HTMLElement>(`[data-station-vista="${id}"]`)
      if (!vista) {
        windows.push({ start: Number.POSITIVE_INFINITY, end: Number.POSITIVE_INFINITY })
        continue
      }
      const rect = vista.getBoundingClientRect()
      windows.push(moveWindowFor(rect.top + scrollY, rect.height, fh))
    }
    route.forEach((id, i) => placeFigure(figures.get(id), figureX(id, cameras[i + 1], fw >= SPLIT_MIN_WIDTH), id))
    // Stacked layout: from the door to the end of the page the camera steps
    // closer, so he sees the visitor off instead of leaving bare wall.
    const lastVista = film.querySelector<HTMLElement>('[data-station-vista="door"]')
    const arrived = windows[windows.length - 1]?.end ?? 0
    const pageEnd = bottom + scrollY - fh
    if (lastVista && route[route.length - 1] === 'door' && pageEnd > arrived) {
      const band = lastVista.getBoundingClientRect()
      const shift = scrollY - pageEnd
      const farewell = farewellPose(fw, fh, band.top + shift, band.bottom + shift)
      if (farewell) {
        const closer = stationCamera('door', farewell, fw, fh, lens)
        const door = cameras[cameras.length - 1]
        const at = figureX('door', door)
        cameras.push({ ...closer, x: at })
        windows.push({ start: arrived, end: pageEnd })
      }
    }
    snow.resize(fw, fh)
    placed = undefined
  }

  // ---- Frame (transform + opacity only) ----------------------------------
  const last = new Map<HTMLElement, Record<string, string>>()
  const write = (node: HTMLElement | null, prop: 'opacity' | 'transform' | 'visibility', value: string) => {
    if (!node) return
    const seen = last.get(node) ?? {}
    if (seen[prop] === value) return
    seen[prop] = value
    last.set(node, seen)
    node.style[prop] = value
  }
  /** A light at zero leaves the compositor. */
  const light = (node: HTMLElement | null, level: number) => {
    write(node, 'visibility', level > 0.004 ? 'visible' : 'hidden')
    write(node, 'opacity', level.toFixed(3))
  }

  // Feature 007: publish whether the big painted Adham is visible, so the small
  // companion steps away (decisions §3). Written only when it flips.
  let stageActive = true
  let figureShown: boolean | undefined
  const publishFigure = (shown: boolean) => {
    if (shown === figureShown) return
    figureShown = shown
    root.dataset.studioFigure = shown ? 'on' : 'off'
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
        id,
        () => {
          posesLive = posesLive.filter((live) => live !== id)
          layer.remove()
          figures.delete(id)
          dirty = true
        },
        () => {
          posesReady.add(id)
          dirty = true
        },
      )
    }
  }

  /** The station whose pose the shadows currently follow. */
  let placed: StationId | undefined
  const followShadow = (id: StationId) => {
    if (placed === id) return
    placed = id
    const layer = figures.get(id)
    if (!layer) return
    const centre = num(layer, '--x') + num(layer, '--w') / 2
    for (const shadow of shadows) if (shadow.id === 'figure') shadow.x = centre - shadow.w / 2
    foot?.style.setProperty('--x', String(centre - num(foot, '--w') / 2))
  }

  const proxy = { p: 0 }
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 }
  let dirty = true

  const render = () => {
    const p = proxy.p
    if (window.scrollY > 0) hydratePoses()
    const entry = clamp01(p)
    const q = Math.max(0, p - 1)
    const camera = p < 1 ? entryCamera(p, start, cameras[0]) : sceneCameraAt(q, cameras)
    const copyShift = wallTransform(camera, start, lens)
    // The pointer swings the view, except while squeezing through the window.
    const free = 1 - clamp01((entry - 0.34) / 0.16) + clamp01((entry - 0.64) / 0.16)
    const seen = {
      x: camera.x + pointer.sx * SWING.x * free,
      y: camera.y + pointer.sy * SWING.y * free,
      z: camera.z,
    }
    const move = `translate3d(${(-seen.x * unit).toFixed(2)}px,${(-seen.y * unit).toFixed(2)}px,${((LENS - seen.z) * unit).toFixed(2)}px)`
    for (const world of worlds) write(world, 'transform', move)

    // The street, and the copy written on its wall.
    const outside = p < 1 && seen.z > STREET_Z + 60
    write(street, 'visibility', outside ? 'visible' : 'hidden')
    if (outside) {
      const open = sashOpening(entry).toFixed(4)
      for (const sash of sashes) {
        if (sash.dataset.open === open) continue
        sash.dataset.open = open
        sash.style.setProperty('--open', open)
      }
    }
    if (copy) {
      const near = copyShift ? clamp01((camera.z - STREET_Z - 420) / 700) : 0
      write(copy, 'opacity', near.toFixed(3))
      if (copyShift && near > 0) {
        write(copy, 'transform', p <= 0 ? 'none' : `translate3d(${copyShift.x.toFixed(2)}px,${copyShift.y.toFixed(2)}px,0) scale(${copyShift.scale.toFixed(4)})`)
      }
      const reachable = near > 0.6 ? 'auto' : 'none'
      if (copy.style.pointerEvents !== reachable) copy.style.pointerEvents = reachable
    }

    // Light: warm dawn behind the window, then the hours of the day.
    const lampOn = isLampOn()
    const dawn = dawnLevel(entry)
    const { weights } = plateMix(dayProgress(q, route.length), lampOn ? NIGHT_SHIFT_SEQUENCE : DAY_SEQUENCE)
    const night = (weights.night ?? 0) * (1 - dawn)
    const lamp = lampLevel(q, fullRoute, lampOn) * (1 - dawn)
    light(lights.dawn, dawn * 0.72)
    light(lights.golden, (weights.golden ?? 0) * 0.62)
    light(lights.dusk, (weights.dusk ?? 0) * 0.62)
    light(lights.night, night)
    light(lights.lamp, lamp * 0.95)
    const bulb = project(LAMP, seen, lens)
    const at = `translate3d(${bulb.x.toFixed(1)}px,${bulb.y.toFixed(1)}px,0)`
    if (night > 0) write(lights.night, 'transform', at)
    if (lamp > 0) write(lights.lamp, 'transform', `${at} scale(${(0.18 + 0.82 * lamp).toFixed(4)})`)
    light(lights.glow, (1 - night) * lerp(0.25, 0.85, 1 - dawn) * (finePointer.matches ? 1 : 0))
    write(
      lights.glow,
      'transform',
      `translate3d(${((pointer.sx * fw) / 2).toFixed(1)}px,${((pointer.sy * fh) / 2).toFixed(1)}px,0)`,
    )

    // Adham, and the shadows that lean away from the light.
    const figureWeights = holdPose(poseWeights(q, fullRoute, posesLive))
    let strongest = 0
    for (const [id, layer] of figures) {
      const weight = figureWeights[id] ?? 0
      strongest = Math.max(strongest, weight)
      showFigure(layer, weight)
      if (weight >= 0.5) followShadow(id)
    }
    for (const shadow of shadows) {
      const x = shadow.x + shadow.z * (0.1 - (0.75 * pointer.sx - 0.09) * 0.42)
      const y = shadow.y - shadow.z * (0.05 + 0.06 * pointer.sy)
      write(shadow.node, 'transform', `translate3d(${(x * unit).toFixed(1)}px,${(y * unit).toFixed(1)}px,${(2 * unit).toFixed(1)}px)`)
    }
    screen?.render(window.scrollY + fh / 2, q >= SCREEN_ON)
    publishFigure(stageActive && strongest > FIGURE_SHOWN_THRESHOLD)
    return { camera: seen, outside }
  }

  // ---- One loop: the GSAP ticker -------------------------------------------
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)')
  const onPointer = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return
    pointer.x = clamp01(event.clientX / Math.max(1, window.innerWidth)) * 2 - 1
    pointer.y = clamp01(event.clientY / Math.max(1, window.innerHeight)) * 2 - 1
  }
  window.addEventListener('pointermove', onPointer, { passive: true })

  let frame = { camera: start, outside: true }
  const tick = (_time: number, delta: number) => {
    if (!stageActive) return
    const dt = Math.min(0.05, Math.max(0, delta / 1000))
    const ease = 1 - Math.exp(-dt * 3.5)
    const dx = pointer.x - pointer.sx
    const dy = pointer.y - pointer.sy
    if (Math.abs(dx) + Math.abs(dy) > 0.002) {
      pointer.sx += dx * ease
      pointer.sy += dy * ease
      dirty = true
    }
    if (dirty) {
      dirty = false
      frame = render()
    }
    snow.draw(dt, frame.outside, frame.camera, lens)
  }

  // ---- Scroll wiring -------------------------------------------------------
  const follow = gsap.quickTo(proxy, 'p', {
    duration: 0.7,
    ease: 'power2.out',
    onUpdate: () => {
      dirty = true
    },
  })
  const target = () => stationProgress(window.scrollY, windows)
  const update = () => {
    // With Lenis the scroll itself already glides: follow it 1:1. Without it
    // (coarse/other pointers) native scroll steps get a short glide here.
    if (root.classList.contains('lenis')) {
      follow.tween.pause()
      proxy.p = target()
      dirty = true
    } else {
      follow(target())
    }
  }
  const refresh = () => {
    measure()
    proxy.p = target()
    frame = render()
  }

  const trigger = ScrollTrigger.create({
    trigger: film,
    start: 'top bottom',
    end: 'bottom top',
    onUpdate: update,
    onRefresh: refresh,
    // Off-screen: the scene leaves the compositor entirely.
    onToggle: (self) => {
      view.style.visibility = self.isActive ? 'visible' : 'hidden'
      stageActive = self.isActive
      dirty = true
      if (!self.isActive) publishFigure(false)
    },
  })
  stageActive = trigger.isActive
  view.style.visibility = stageActive ? 'visible' : 'hidden'
  refresh()
  gsap.ticker.add(tick)

  // Theme flips re-light the room at once (night shift ⇄ day).
  const themeObserver = new MutationObserver(() => {
    dirty = true
  })
  themeObserver.observe(root, { attributes: true, attributeFilter: ['data-appearance'] })

  // Late layout (web fonts, images above) moves the vistas: re-measure.
  let refreshTimer: number | undefined
  const resizeObserver = new ResizeObserver(() => {
    window.clearTimeout(refreshTimer)
    refreshTimer = window.setTimeout(() => ScrollTrigger.refresh(), 150)
  })
  resizeObserver.observe(film)

  // Keyboard: a link of the opening copy takes focus only where it can be seen.
  const onCopyFocus = () => {
    if (window.scrollY > fh * 0.5) window.scrollTo({ top: 0 })
  }
  copy?.addEventListener('focusin', onCopyFocus)

  root.dataset.studioStage = 'live'

  return () => {
    trigger.kill()
    follow.tween.kill()
    gsap.ticker.remove(tick)
    window.removeEventListener('pointermove', onPointer)
    copy?.removeEventListener('focusin', onCopyFocus)
    themeObserver.disconnect()
    resizeObserver.disconnect()
    window.clearTimeout(refreshTimer)
    snow.stop()
    screen?.stop()
    host.style.removeProperty('--stage-tail')
    for (const [id, layer] of figures) if (id !== 'desk') layer.remove()
    for (const node of last.keys()) {
      for (const prop of ['opacity', 'transform', 'visibility']) node.style.removeProperty(prop)
    }
    view.style.removeProperty('visibility')
    copy?.style.removeProperty('pointer-events')
    if (deskFigure) {
      deskFigure.dataset.shown = '1'
      deskFigure.style.removeProperty('opacity')
    }
    for (const sash of sashes) {
      sash.style.removeProperty('--open')
      delete sash.dataset.open
    }
    delete root.dataset.studioFigure
  }
}

/** A world-unit custom property of a plate. */
function num(node: HTMLElement, name: string): number {
  return parseFloat(node.style.getPropertyValue(name)) || 0
}

/** Shows or hides a figure layer; the timed dissolve is CSS (`[data-shown]`). */
function showFigure(node: HTMLElement, weight: number): void {
  const shown = weight >= 0.5 ? '1' : '0'
  if (node.dataset.shown === shown) return
  node.dataset.shown = shown
}

/** An empty pose plate — same markup as the welcome pose in StudioScene. */
function buildFigure(id: StationId): HTMLElement {
  const figure = el('div', 'scene-plate scene-figure')
  figure.dataset.figure = ''
  figure.dataset.pose = id
  figure.dataset.shown = '0'
  const { w, h, top } = figurePlate(id)
  for (const [name, value] of Object.entries({ '--w': w, '--h': h, '--y': top, '--z': FIGURE_Z, '--x': 0 })) {
    figure.style.setProperty(name, String(value))
  }
  return figure
}

function placeFigure(layer: HTMLElement | undefined, centre: number, id: StationId): void {
  layer?.style.setProperty('--x', String(centre - figurePlate(id).w / 2))
}

/**
 * Creates the pose's eager `<img>` once the visitor scrolls (FR-011).
 * Inserting it with `src` already set avoids a Blink compositor bug where
 * assigning `src` later can keep the decoded bitmap unpainted.
 */
function hydrateFigure(layer: HTMLElement, id: StationId, onError: () => void, onReady: () => void): void {
  const pose = STATION_POSES[id]
  const img = el('img', '')
  img.alt = ''
  img.decoding = 'async'
  img.width = pose.width
  img.height = pose.height
  img.draggable = false
  img.addEventListener('error', onError, { once: true })
  img.addEventListener('load', onReady, { once: true })
  img.src = pose.src
  layer.appendChild(img)
}

/**
 * The painted monitor on his desk shows the featured project in the middle of
 * the viewport: the same covers the page lists (`[data-project-cover]`).
 * Decorative — the page beside it carries the content. Null when no project
 * on the page has a cover.
 */
function createProjectScreen(film: HTMLElement, node: HTMLElement | null) {
  const covers = Array.from(film.querySelectorAll<HTMLImageElement>('img[data-project-cover]'))
  if (!node || covers.length === 0) return null
  let centres: number[] = []
  let frames: HTMLImageElement[] = []
  let shown = -1
  return {
    measure(scrollY: number) {
      centres = covers.map((cover) => {
        const rect = cover.getBoundingClientRect()
        return rect.top + scrollY + rect.height / 2
      })
    },
    hydrate() {
      if (frames.length) return
      frames = covers.map((cover) => {
        const img = el('img', 'scene-screen-cover')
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
    stop() {
      for (const img of frames) img.remove()
      frames = []
      delete node.dataset.on
    },
  }
}

/**
 * Snow between the street and the visitor, in the scene's own space, so it
 * streams past as the camera moves in. Winter only, and still (gone) while
 * "Ambient motion" is off.
 */
function createSnow(canvas: HTMLCanvasElement | null) {
  const ctx = canvas?.getContext('2d') ?? null
  const root = document.documentElement
  const flakes = Array.from({ length: FLAKES }, () => ({
    x: WINDOW.x + (Math.random() - 0.5) * 5200,
    y: Math.random() * 3400 - 1200,
    z: STREET_Z + 40 + Math.random() * 2100,
    r: 3 + Math.random() * 7,
    v: 70 + Math.random() * 110,
    phase: Math.random() * Math.PI * 2,
  }))
  let fw = 0
  let fh = 0
  let time = 0
  let clean = true
  const clear = () => {
    if (clean || !ctx) return
    ctx.clearRect(0, 0, fw, fh)
    clean = true
  }
  return {
    resize(width: number, height: number) {
      if (!canvas || !ctx) return
      fw = width
      fh = height
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      clean = true
    },
    draw(dt: number, outside: boolean, camera: Point3, lens: number) {
      if (!ctx) return
      const falling = root.dataset.season === 'winter' && root.dataset.ambientPaused !== 'true'
      if (!outside || !falling) {
        clear()
        return
      }
      time += dt
      ctx.clearRect(0, 0, fw, fh)
      clean = false
      ctx.fillStyle = '#fff'
      for (const flake of flakes) {
        flake.y += flake.v * dt
        flake.x += Math.sin(time / 1.4 + flake.phase) * 14 * dt
        if (flake.y > 2300) flake.y = -1200
        const distance = camera.z - flake.z
        if (distance < 60) continue
        const { x, y, scale } = project(flake, camera, lens)
        const r = Math.min(flake.r * scale * 0.5, 26)
        const sx = fw / 2 + x
        const sy = fh / 2 + y
        if (sx < -30 || sx > fw + 30 || sy < -30 || sy > fh + 30) continue
        ctx.globalAlpha = clamp01((distance - 60) / 260) * (r > 9 ? 0.5 : 0.88)
        ctx.beginPath()
        ctx.arc(sx, sy, r, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
    },
    stop: clear,
  }
}
