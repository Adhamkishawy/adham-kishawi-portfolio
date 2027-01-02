'use client'

import { useEffect } from 'react'

import { whenLaidOut } from '@/lib/lay-out-late'
import { motionEnvironment } from '@/lib/motion-gating'
import { CINEMATIC_QUERY, type StationId } from '@/lib/studio-day'

interface StudioDayLoaderProps {
  /** Stations on the page, in page order (sections absent from the page are left out). */
  route: StationId[]
}

const FINE_POINTER_QUERY = '(pointer: fine)'

type Runtime = typeof import('./studio-day-runtime')
type Part = { stop?: () => void; starting: boolean; generation: number }

/**
 * The Home-only island that decides what runs behind the page: the scene
 * itself is server HTML (StudioScene, specs/010-into-the-painting).
 *
 * After `load` + idle, and only while the motion gate is full (no reduced
 * motion, no save-data):
 * - the scene's camera, on all screen sizes (`CINEMATIC_QUERY`);
 * - Lenis, on fine pointers only (touch keeps its native feel).
 * Both are torn down when the gate or the media queries change, and on
 * unmount. A hidden tab needs no teardown: rAF — and with it the GSAP ticker
 * that drives Lenis and the camera — simply stops.
 *
 * `data-studio-stage` on <html> tells the CSS what the cinematic layout
 * shows: `pending` (camera coming — windows stay quiet), `live` (the room
 * follows the page) or `static` (the gate said no: the page opens on the
 * still window and every section shows its framed still).
 */
export default function StudioDayLoader({ route }: StudioDayLoaderProps) {
  const routeKey = route.join(',')

  useEffect(() => {
    const host = document.querySelector<HTMLElement>('[data-studio-stage-host]')
    if (!host) return
    const stations = routeKey ? (routeKey.split(',') as StationId[]) : []
    const root = document.documentElement
    const env = motionEnvironment()
    const cinematic = window.matchMedia(CINEMATIC_QUERY)
    const fine = window.matchMedia(FINE_POINTER_QUERY)
    const stage: Part = { starting: false, generation: 0 }
    const lenis: Part = { starting: false, generation: 0 }
    let runtime: Promise<Runtime> | undefined
    let ready = false
    let disposed = false

    const load = () => (runtime ??= import('./studio-day-runtime'))

    const sync = (part: Part, want: boolean, start: (rt: Runtime) => Promise<() => void>) => {
      if (want && !part.stop && !part.starting) {
        part.starting = true
        const generation = ++part.generation
        load()
          .then(start)
          .then((stop) => {
            part.starting = false
            // The gate may have flipped while the chunk loaded.
            if (disposed || generation !== part.generation) stop()
            else part.stop = stop
          })
          .catch(() => {
            part.starting = false
          })
      } else if (!want) {
        part.generation++
        part.stop?.()
        part.stop = undefined
      }
    }

    const evaluate = () => {
      const input = env.read()
      // Story motion: only the system preferences gate it — the header's ambient
      // toggle pauses decoration, never the camera (resolveStoryGate).
      const motionOk = !input.prefersReducedMotion && !input.saveData
      const wantStage = motionOk && cinematic.matches && stations.length > 0
      const wantLenis = motionOk && fine.matches

      if (!cinematic.matches) delete root.dataset.studioStage
      else if (!wantStage) root.dataset.studioStage = 'static'
      else if (root.dataset.studioStage !== 'live') root.dataset.studioStage = 'pending'

      if (!ready) return
      sync(stage, wantStage, (rt) => rt.startStage(host, stations))
      sync(lenis, wantLenis, (rt) => rt.startLenis())
      if (!wantStage && root.dataset.studioStage === 'live') root.dataset.studioStage = 'static'
    }

    // Decoration never fetches while the document is loading (same rule as
    // AmbientSeasonLoader): wait for `load`, then for idle. On phones
    // (< 1024px) wait for the first interaction or 6s so the hero stays
    // responsive during initial load.
    let cancelStart = () => {}
    const runStart = () => {
      cancelStart = whenLaidOut(
        () => {
          ready = true
          evaluate()
        },
        { timeout: 2_500, pause: 600 },
      )
    }
    if (window.innerWidth < 1024) {
      let started = false
      const wake = () => {
        if (started) return
        started = true
        cleanupWake()
        runStart()
      }
      const events = ['scroll', 'pointerdown', 'touchstart', 'keydown'] as const
      const fallback = window.setTimeout(wake, 6_000)
      const cleanupWake = () => {
        window.clearTimeout(fallback)
        events.forEach((ev) => window.removeEventListener(ev, wake))
      }
      events.forEach((ev) => window.addEventListener(ev, wake, { passive: true, once: true }))
      cancelStart = cleanupWake
    } else {
      runStart()
    }

    const unsubscribe = env.subscribe(() => evaluate())
    cinematic.addEventListener('change', evaluate)
    fine.addEventListener('change', evaluate)

    return () => {
      disposed = true
      unsubscribe()
      cinematic.removeEventListener('change', evaluate)
      fine.removeEventListener('change', evaluate)
      cancelStart()
      sync(stage, false, async () => () => {})
      sync(lenis, false, async () => () => {})
      delete root.dataset.studioStage
    }
  }, [routeKey])

  return null
}
