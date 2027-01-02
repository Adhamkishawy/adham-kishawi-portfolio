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
  ROOM_OBJECTS,
  STREET_Z,
  SWING,
  WINDOW,
  bareWallLevel,
  betweenCameras,
  branchLevel,
  chairLevel,
  dawnLevel,
  entryCamera,
  figurePlate,
  figureShadow,
  figureX,
  lampShadow,
  objectCamera,
  objectMiddle,
  objectShift,
  project,
  sashOpening,
  stationCamera,
  sunShadow,
  wallTransform,
  welcomeCamera,
  type Point3,
  type RoomObjectId,
  type ScreenBox,
  type ShadowLight,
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
const FLAKES = 240
/** The night picture is 6400 units wide (globals.css): its centre never leaves the view by more than this. */
const LIGHT_REACH = 1300

/**
 * Drives the scene inside `host` (StudioScene's markup) from scroll. Resolves
 * to a stop function that puts the server's opening frame back.
 */
export async function startStage(host: HTMLElement, route: readonly StationId[]): Promise<Stop> {
  const { gsap, ScrollTrigger } = await loadGsap()
  // Reading GSAP and setting the stage are two jobs: let the page answer between them.
  await new Promise((resolve) => setTimeout(resolve))
  const film = host.parentElement
  const view = host.querySelector<HTMLElement>('[data-scene]')
  const room = host.querySelector<HTMLElement>('[data-scene-room]')
  if (!film || !view || !room || route.length === 0) return () => {}

  const root = document.documentElement
  const find = (selector: string) => host.querySelector<HTMLElement>(selector)
  const worlds = Array.from(host.querySelectorAll<HTMLElement>('[data-scene-world]'))
  const roomStage = find('[data-scene-stage="room"]')
  const street = find('[data-scene-stage="street"]')
  const branch = host.querySelector<HTMLElement>('.scene-branch')
  const bareWall = find('[data-plate="bare-wall"]')
  const sunPatch = find('[data-plate="sun-patch"]')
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
  // His shadow in every pose: copies of the welcome's (StudioScene, FigureCast).
  const casts = new Map<StationId, Cast[]>()
  const deskCasts = Array.from(host.querySelectorAll<HTMLElement>('[data-cast]'))
  for (const id of figures.keys()) {
    casts.set(id, deskCasts.map((node) => (id === 'desk' ? castOf(node) : copyCast(node, id))))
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
  /** The chair and its shadows (see chairLevel). */
  const chair = ['[data-plate="chair"]', '[data-plate="foot-chair"]', '[data-shadow="chair"]'].map(find)
  // Sections that live on a thing in the room (specs/012-room-objects).
  const objects = new Map<StationId, RoomSection>()
  for (const id of route) {
    const node = film.querySelector<HTMLElement>(`[data-room-object][data-station="${id}"]`)
    const name = node?.dataset.roomObject as RoomObjectId | undefined
    if (!node || !name || !(name in ROOM_OBJECTS)) continue
    objects.set(id, {
      node,
      anchor: node.querySelector<HTMLElement>('[data-room-anchor]') ?? node,
      painted: Array.from(host.querySelectorAll<HTMLElement>(`[data-stand-in="${name}"]`)),
      object: ROOM_OBJECTS[name],
      left: 0,
      top: 0,
      width: 1,
      height: 1,
      ownTop: 0,
      ownHeight: 1,
    })
  }
  const snow = createSnow(find('[data-scene-snow]') as HTMLCanvasElement | null)

  // ---- Geometry (read once per refresh) ----------------------------------
  let fw = 1
  let fh = 1
  let unit = 1
  let lens = LENS
  let start: Point3 = { x: WINDOW.x, y: WINDOW.y, z: STREET_Z + 2300 }
  /** Where the camera rests, in page order: the welcome, then every station and its object. */
  let stops: CameraStop[] = [{ q: 0, camera: () => start }]
  /** Window 0 is the entry, window i the move to stop i. */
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
    const still = (q: number, camera: Point3): CameraStop => ({ q, camera: () => camera })
    // In both languages he stands on the left: the free wall for the words is on his other side.
    const welcomeStop = welcomeCamera(framing('desk'), fw >= SPLIT_MIN_WIDTH ? 1 - SPLIT_FRAMING.anchorLtr : 0.5, fw, fh, lens)
    stops = [still(0, welcomeStop)]
    // The room runs on under the footer: its links stand on the painted floor.
    const bottom = document.body.getBoundingClientRect().bottom
    const tail = bottom - film.getBoundingClientRect().bottom
    host.style.setProperty('--stage-tail', `${Math.max(0, Math.ceil(tail))}px`)
    const scrollY = window.scrollY
    screen?.measure(scrollY)

    const hello = welcome?.getBoundingClientRect()
    const entryEnd = hello ? hello.top + scrollY + hello.height / 2 - fh / 2 : fh
    windows = [{ start: 0, end: Math.max(1, entryEnd) }]
    route.forEach((id, i) => {
      const camera = stationCamera(id, framing(id), fw, fh, lens)
      stops.push(still(i + 1, camera))
      const x = figureX(id, camera, fw >= SPLIT_MIN_WIDTH)
      placeFigure(figures.get(id), x, id)
      for (const cast of casts.get(id) ?? []) placeCast(cast, x)
      const vista = film.querySelector<HTMLElement>(`[data-station-vista="${id}"]`)
      const rect = vista?.getBoundingClientRect()
      const move = rect
        ? moveWindowFor(rect.top + scrollY, rect.height, fh)
        : { start: Number.POSITIVE_INFINITY, end: Number.POSITIVE_INFINITY }
      // After an object the camera waits a little before it leaves: time to finish reading.
      if (stops[stops.length - 2]?.section) {
        move.start = Math.max(move.start, windows[windows.length - 1].end) + fh * DWELL
        move.end = Math.max(move.end, move.start + fh * 0.3)
      }
      windows.push(move)

      const section = objects.get(id)
      if (!section) return
      measureSection(section, scrollY)
      stops.push({
        q: i + 1,
        section,
        // Solved from where the page has the element right now, so the room follows the scroll.
        camera: (y) => objectCamera(section.object, boxOf(section, y), fw, fh, lens),
      })
      // Arrived when the object sits in the middle of the view, or under the header if it is taller.
      windows.push({ start: move.end, end: Math.max(move.end + fh * 0.3, restingScroll(section, fh)) })
    })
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
        const door = stops[stops.length - 1].camera(scrollY)
        const closer = stationCamera('door', farewell, fw, fh, lens)
        stops.push(still(route.length, { ...closer, x: figureX('door', door) }))
        windows.push({ start: arrived, end: pageEnd })
      }
    }
    snow.resize(fw, fh)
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
      for (const { img } of casts.get(id) ?? []) img.src = `/studio/scene/figure-${id}-shadow.webp`
      hydrateFigure(
        layer,
        id,
        () => {
          posesLive = posesLive.filter((live) => live !== id)
          for (const { node } of casts.get(id) ?? []) node.remove()
          casts.delete(id)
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

  const proxy = { p: 0 }
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 }
  let dirty = true

  const render = () => {
    const p = proxy.p
    const scroll = window.scrollY
    if (scroll > 0) hydratePoses()
    const entry = clamp01(p)
    // Between which two stops, and how far; `q` counts stations only, for the day and his poses.
    const at = Math.min(Math.max(0, p - 1), stops.length - 1)
    const from = stops[Math.floor(at)]
    const to = stops[Math.min(Math.floor(at) + 1, stops.length - 1)]
    const along = at - Math.floor(at)
    const q = lerp(from.q, to.q, along)
    const camera =
      p < 1
        ? entryCamera(p, start, from.camera(scroll))
        : along === 0
          ? from.camera(scroll)
          : betweenCameras(from.camera(scroll), to.camera(scroll), along)
    const near = p < 1 ? 0 : closeness(stops, at)
    const copyShift = wallTransform(camera, start, lens)
    // The pointer swings the view, except while squeezing through the window.
    // It is still while an object is being read.
    const free = (1 - clamp01((entry - 0.34) / 0.16) + clamp01((entry - 0.64) / 0.16)) * (1 - near)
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
      if (branch) write(branch, 'opacity', p <= 0 ? '' : branchLevel(seen.z).toFixed(3))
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
      // Its own layer only while it travels: scaling huge type anew each frame is slow, at rest it stays sharp.
      const layer = p > 0 && near > 0 ? 'transform' : ''
      if (copy.style.willChange !== layer) copy.style.willChange = layer
      const reachable = near > 0.6 ? 'auto' : 'none'
      if (copy.style.pointerEvents !== reachable) copy.style.pointerEvents = reachable
    }

    // Light: warm dawn behind the window, then the hours of the day.
    const lampOn = isLampOn()
    const dawn = dawnLevel(entry)
    const day = dayProgress(q, route.length)
    const { weights } = plateMix(day, lampOn ? NIGHT_SHIFT_SEQUENCE : DAY_SEQUENCE)
    const night = (weights.night ?? 0) * (1 - dawn)
    const lamp = lampLevel(q, fullRoute, lampOn) * (1 - dawn)
    light(lights.dawn, dawn * 0.72)
    light(lights.golden, (weights.golden ?? 0) * 0.62)
    light(lights.dusk, (weights.dusk ?? 0) * 0.62)
    light(lights.night, night)
    light(lights.lamp, lamp * 0.95)
    // Close to the wall the lamp is beside or behind the camera: its light then
    // comes from that side, never from further than the night reaches.
    const ahead = Math.max(seen.z - LAMP.z, 700)
    const bulb = project({ ...LAMP, z: seen.z - ahead }, seen, lens)
    const reach = LIGHT_REACH * unit
    bulb.x = Math.max(-reach, Math.min(reach, bulb.x))
    bulb.y = Math.max(-reach, Math.min(reach, bulb.y))
    const lit = `translate3d(${bulb.x.toFixed(1)}px,${bulb.y.toFixed(1)}px,0)`
    if (night > 0) write(lights.night, 'transform', lit)
    if (lamp > 0) write(lights.lamp, 'transform', `${lit} scale(${(0.18 + 0.82 * lamp).toFixed(4)})`)
    light(lights.glow, (1 - night) * lerp(0.25, 0.85, 1 - dawn) * (finePointer.matches ? 1 : 0))
    write(
      lights.glow,
      'transform',
      `translate3d(${((pointer.sx * fw) / 2).toFixed(1)}px,${((pointer.sy * fh) / 2).toFixed(1)}px,0)`,
    )

    // Adham, and the shadows that lean away from the light.
    const figureWeights = holdPose(poseWeights(q, fullRoute, posesLive))
    const sun = sunShadow(day, pointer.sx)
    let strongest = 0
    for (const [id, layer] of figures) {
      const weight = figureWeights[id] ?? 0
      // Close to an object he has stepped out of the picture, and the small one may come.
      const shown = near > 0.5 ? 0 : weight
      strongest = Math.max(strongest, shown)
      showFigure(layer, shown)
      for (const cast of casts.get(id) ?? []) {
        showFigure(cast.node, shown)
        if (shown >= 0.5) turnCast(cast, sun, lamp, night)
      }
    }
    light(bareWall, bareWallLevel(q))
    // The day's sun reaches this wall when the camera comes close to what hangs on it.
    light(sunPatch, near * (1 - night) * (1 - lamp) * (1 - 0.45 * (weights.dusk ?? 0)))
    const chairShown = p < 1 ? '' : chairLevel(seen.z).toFixed(3)
    for (const part of chair) write(part, 'opacity', chairShown === '1.000' ? '' : chairShown)
    for (const shadow of shadows) {
      const x = shadow.x + shadow.z * sun.lean * 0.5
      const y = shadow.y - shadow.z * (0.05 + 0.06 * pointer.sy)
      write(shadow.node, 'transform', `translate3d(${(x * unit).toFixed(1)}px,${(y * unit).toFixed(1)}px,${(2 * unit).toFixed(1)}px)`)
    }
    // Up close the page's own screen takes over.
    screen?.render(scroll + fh / 2, q >= SCREEN_ON && near < 0.55)
    stops.forEach(({ section }, i) => {
      if (section) hangSection(section, scroll, seen, p < 1 ? -1 : at - i)
    })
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
  let seenScroll = window.scrollY
  let sinceCheck = 0
  const tick = (_time: number, delta: number) => {
    if (!stageActive) return
    // The page moved and no scroll event told the camera (a layout or a glide during start-up).
    // About once a second: asking for the scroll makes the browser lay the page out.
    sinceCheck += delta
    if (sinceCheck > 1000) {
      sinceCheck = 0
      if (window.scrollY !== seenScroll) update()
    }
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
  /** Puts a section's element on its object: glued while the camera travels, untouched at rest. */
  const hangSection = (section: RoomSection, scroll: number, camera: Point3, from: number) => {
    const { node, painted } = section
    const shown = handOver(from)
    // What happens on the object itself (its window opens, its heading soaks in) waits for the camera.
    const away = from < -ARRIVED || shown <= 0
    if (away !== 'away' in node.dataset) {
      if (away) node.dataset.away = ''
      else delete node.dataset.away
    }
    write(node, 'opacity', shown >= 1 ? '' : shown.toFixed(3))
    const events = shown > 0.6 ? '' : 'none'
    if (node.style.pointerEvents !== events) node.style.pointerEvents = events
    for (const plate of painted) write(plate, 'opacity', (1 - clamp01((shown - 0.15) / 0.55)).toFixed(3))
    if (shown <= 0) return
    const shift = objectShift(section.object, boxOf(section, scroll), camera, fw, fh, lens)
    const resting = !shift || (Math.abs(shift.scale - 1) < 5e-4 && Math.abs(shift.x) + Math.abs(shift.y) < 0.4)
    write(
      node,
      'transform',
      resting ? '' : `translate3d(${shift.x.toFixed(2)}px,${shift.y.toFixed(2)}px,0) scale(${shift.scale.toFixed(5)})`,
    )
  }

  const target = () => stationProgress(window.scrollY, windows)
  const update = () => {
    seenScroll = window.scrollY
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

  // Keyboard: whatever takes focus inside an object brings the camera to it.
  const onObjectFocus = (event: FocusEvent) => {
    for (const [, section] of objects) {
      if (!section.node.contains(event.target as Node) || section.node.style.opacity === '') continue
      window.scrollTo({ top: restingScroll(section, fh) })
    }
  }
  film.addEventListener('focusin', onObjectFocus)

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
    film.removeEventListener('focusin', onObjectFocus)
    for (const [, { node }] of objects) {
      for (const prop of ['pointer-events', 'transform-origin']) node.style.removeProperty(prop)
      delete node.dataset.away
    }
    themeObserver.disconnect()
    resizeObserver.disconnect()
    window.clearTimeout(refreshTimer)
    snow.stop()
    screen?.stop()
    host.style.removeProperty('--stage-tail')
    for (const [id, layer] of figures) if (id !== 'desk') layer.remove()
    for (const [id, set] of casts) {
      for (const { node } of set) {
        if (id === 'desk') node.dataset.shown = '1'
        else node.remove()
      }
    }
    for (const node of last.keys()) {
      for (const prop of ['opacity', 'transform', 'visibility']) node.style.removeProperty(prop)
    }
    view.style.removeProperty('visibility')
    copy?.style.removeProperty('pointer-events')
    copy?.style.removeProperty('will-change')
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

/** A camera's resting place; `q` is the station it belongs to. */
type CameraStop = { q: number; camera: (scroll: number) => Point3; section?: RoomSection }

/** A page section that lives on a thing in the room, with its place in the page. */
type RoomSection = {
  node: HTMLElement
  /** The part of the section that covers the painted object. */
  anchor: HTMLElement
  /** Its painted stand-ins in the scene. */
  painted: HTMLElement[]
  object: (typeof ROOM_OBJECTS)[RoomObjectId]
  left: number
  top: number
  width: number
  height: number
  /** The whole section, its heading included. */
  ownTop: number
  ownHeight: number
}

/** How long the camera stays on an object that is wholly in view, in frame heights of scroll. */
const DWELL = 0.22

/** This close to its stop (in stops) the camera counts as arrived. */
const ARRIVED = 0.16

/** Room kept for the floating header above an object, px. */
const HEADER_CLEAR = 104

/** Reads the section's place with the camera's shift taken off. */
function measureSection(section: RoomSection, scroll: number): void {
  const { node, anchor } = section
  const shifted = node.style.transform
  node.style.transform = 'none'
  const rect = anchor.getBoundingClientRect()
  const own = node.getBoundingClientRect()
  node.style.transform = shifted
  section.left = rect.left
  section.top = rect.top + scroll
  section.width = rect.width || 1
  section.height = rect.height || 1
  section.ownTop = own.top + scroll
  section.ownHeight = own.height || 1
  const middle = objectMiddle(section.object, section.width, section.height)
  node.style.transformOrigin = `${rect.left - own.left + rect.width / 2}px ${rect.top - own.top + middle}px`
}

/** The section in the middle of the view, or its heading just under the header if it is taller. */
function restingScroll(section: RoomSection, fh: number): number {
  return section.ownTop - Math.max(HEADER_CLEAR, (fh - section.ownHeight) / 2)
}

function boxOf(section: RoomSection, scroll: number): ScreenBox {
  return {
    cx: section.left + section.width / 2,
    cy: section.top - scroll + objectMiddle(section.object, section.width, section.height),
    w: section.width,
  }
}

/**
 * How much of the page's element shows at `from` stops past its object: the
 * painted one hands over on the way in, and takes back a little sooner on the
 * way out.
 */
function handOver(from: number): number {
  return from < 0 ? clamp01((from + 0.48) / 0.2) : clamp01((0.5 - from) / 0.2)
}

/** 0 at a station's own framing … 1 at its object. */
function closeness(stops: readonly CameraStop[], at: number): number {
  let near = 0
  stops.forEach((stop, i) => {
    if (stop.section) near = Math.max(near, 1 - Math.min(1, Math.abs(at - i)))
  })
  return near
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

/** One surface his shadow falls on, for one pose. */
type Cast = { on: string; node: HTMLElement; img: HTMLImageElement; x: number }

function castOf(node: HTMLElement): Cast {
  return {
    on: node.dataset.cast ?? '',
    node,
    img: node.querySelector('img') as HTMLImageElement,
    x: num(node, '--x') + (node.dataset.cast === 'lamp' ? 0 : num(node, '--w') / 2),
  }
}

/** The same surface for another pose; its picture is fetched together with the pose. */
function copyCast(desk: HTMLElement, id: StationId): Cast {
  const node = desk.cloneNode(true) as HTMLElement
  node.dataset.castPose = id
  node.dataset.shown = '0'
  const { w, h } = figureShadow(id)
  node.style.setProperty('--sw', String(w))
  node.style.setProperty('--sh', String(h))
  const cast = castOf(node)
  cast.img.removeAttribute('src')
  desk.parentNode?.insertBefore(node, desk.nextSibling)
  return cast
}

function placeCast(cast: Cast, centre: number): void {
  cast.x = centre
  const left = cast.on === 'lamp' ? centre : centre - num(cast.node, '--w') / 2
  cast.node.style.setProperty('--x', String(left))
}

/** Turns a shadow away from the light: the sun lays it over the floor and up the wall, the lamp along the floor. */
function turnCast({ on, img, x }: Cast, sun: ShadowLight, lamp: number, night: number): void {
  const { style } = img
  if (on === 'lamp') {
    const { angle, length } = lampShadow(x)
    style.opacity = (0.75 * lamp).toFixed(3)
    style.transform = `rotate(${angle.toFixed(2)}deg) scale(0.62,${length.toFixed(3)})`
    return
  }
  // One light at a time: the lamp lit, the sun's shadow is gone from the wall.
  style.opacity = (0.4 * (1 - 0.72 * night) * (1 - lamp)).toFixed(3)
  style.transform =
    on === 'floor'
      ? `skewX(${((-Math.atan(sun.lean) * 180) / Math.PI).toFixed(2)}deg) scaleY(${(1 / sun.drop).toFixed(3)})`
      : `translate3d(calc(${(sun.lean * FIGURE_Z).toFixed(1)} * var(--u)),calc(${(sun.drop * FIGURE_Z).toFixed(1)} * var(--u)),0)`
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
      const shownOnPage = covers.findIndex((cover) => cover.closest('[data-current]'))
      if (on && frames.length && shownOnPage >= 0) next = shownOnPage
      else if (on && frames.length) {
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
  const isMobileSnow = typeof window !== 'undefined' && window.innerWidth < 1024
  const flakeCount = isMobileSnow ? 60 : FLAKES
  const flakes = Array.from({ length: flakeCount }, () => ({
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
  let pendingDt = 0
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
      const dpr = width < 1024 ? 1 : Math.min(window.devicePixelRatio || 1, 1.5)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      clean = true
    },
    draw(dt: number, outside: boolean, camera: Point3, lens: number) {
      if (!ctx) return
      const falling = root.dataset.season === 'winter' && root.dataset.ambientPaused !== 'true'
      if (!outside || !falling) {
        pendingDt = 0
        clear()
        return
      }
      if (fw < 1024) {
        pendingDt += dt
        if (pendingDt < 0.032) return
        dt = pendingDt
        pendingDt = 0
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
