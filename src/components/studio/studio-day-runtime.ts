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
 *
 * Only transform and opacity change while scrolling; layout is read once per
 * refresh (resize, fonts, content) and never inside a frame.
 */
import {
  LAMP_FOCAL,
  PAINTING,
  PLATES,
  STATIONS,
  DAY_SEQUENCE,
  NIGHT_SHIFT_SEQUENCE,
  availablePlates,
  baseZoom,
  cameraAt,
  clamp01,
  coverBox,
  dayProgress,
  lampLevel,
  layerOpacities,
  moveWindowFor,
  plateMix,
  stationProgress,
  type MoveWindow,
  type StationId,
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
  const poses = fullRoute.map((id) => STATIONS[id])
  const maxZoom = Math.max(...poses.map((pose) => pose.zoom))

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
    img.src = PLATES[id].src
    img.style.opacity = i === 0 ? '1' : '0'
    return img
  })
  const night = el('div', 'studio-stage-night')
  const lamp = el('div', 'studio-stage-lamp')
  // appendChild, not append(): the Workers types merge an HTMLRewriter
  // `Element.append` overload into the DOM one.
  for (const node of [...images, night, lamp]) camera.appendChild(node)
  view.appendChild(camera)
  host.appendChild(view)

  // ---- Geometry (read once per refresh) ----------------------------------
  let fw = 1
  let fh = 1
  let baseW = 1
  let windows: MoveWindow[] = []
  let fadeEnd = 1

  const measure = () => {
    fw = view.clientWidth || window.innerWidth
    fh = view.clientHeight || window.innerHeight
    const bz = baseZoom(PAINTING.width, PAINTING.height, fw, fh, maxZoom)
    const base = coverBox(PAINTING.width, PAINTING.height, fw, fh, bz, 0.5, 0.5)
    baseW = base.w
    camera.style.width = `${base.w}px`
    camera.style.height = `${base.h}px`
    const scrollY = window.scrollY
    windows = route.map((id) => {
      const vista = container.querySelector<HTMLElement>(`[data-station-vista="${id}"]`)
      if (!vista) return { start: Number.POSITIVE_INFINITY, end: Number.POSITIVE_INFINITY }
      const rect = vista.getBoundingClientRect()
      return moveWindowFor(rect.top + scrollY, rect.height, fh)
    })
    // The painting fades in with the first scroll only: at the top of the
    // page it is fully transparent, so it never competes with the hero's
    // LCP image — and its paint lands after the first input.
    fadeEnd = Math.max(1, (windows[0]?.end ?? fh) * 0.8)
  }

  // ---- Frame (transform + opacity only) ----------------------------------
  const last: Record<string, string> = {}
  const write = (node: HTMLElement, key: string, prop: 'opacity' | 'transform', value: string) => {
    if (last[key] === value) return
    last[key] = value
    node.style[prop] = value
  }

  const render = (q: number) => {
    const pose = cameraAt(q, poses)
    const box = coverBox(PAINTING.width, PAINTING.height, fw, fh, pose.zoom, pose.fx, pose.fy)
    const scale = box.w / baseW
    write(
      camera,
      'camera',
      'transform',
      `translate3d(${box.x.toFixed(2)}px,${box.y.toFixed(2)}px,0) scale(${scale.toFixed(5)})`,
    )

    const lampOn = isLampOn()
    const mix = plateMix(
      dayProgress(q, route.length),
      lampOn ? NIGHT_SHIFT_SEQUENCE : DAY_SEQUENCE,
      plates,
    )
    const opacities = layerOpacities(plates, mix.weights)
    images.forEach((img, i) => write(img, `plate-${i}`, 'opacity', opacities[plates[i]].toFixed(3)))
    write(night, 'night', 'opacity', mix.overlay.toFixed(3))

    const level = lampLevel(q, fullRoute, lampOn)
    write(lamp, 'lamp-o', 'opacity', (level * 0.85).toFixed(3))
    write(
      lamp,
      'lamp-t',
      'transform',
      `translate(-50%,-50%) scale(${(0.18 + 0.82 * level).toFixed(4)})`,
    )

    write(view, 'view', 'opacity', clamp01(window.scrollY / fadeEnd).toFixed(3))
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
    },
  })
  view.style.visibility = trigger.isActive ? 'visible' : 'hidden'

  // Theme flips re-light the room at once (night shift ⇄ day).
  const themeObserver = new MutationObserver(() => render(proxy.q))
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-appearance'],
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
    view.remove()
  }
}
