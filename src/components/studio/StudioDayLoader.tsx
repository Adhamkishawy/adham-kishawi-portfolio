'use client'

import { useEffect, useRef } from 'react'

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
 * "A Day in the Studio" (specs/005-studio-immersion/studio-day.md §2): the
 * Home-only island that decides what runs, and the empty layer the desktop
 * stage is built into (`aria-hidden`, absolutely positioned — no layout).
 *
 * After `load` + idle, and only while the motion gate is full (no reduced
 * motion, no save-data, ambient motion not paused):
 * - the stage, on the cinematic layout (≥ 1024 px, CINEMATIC_QUERY);
 * - Lenis, on fine pointers only (touch keeps its native feel).
 * Both are torn down when the gate or the media queries change, and on
 * unmount. A hidden tab needs no teardown: rAF — and with it the GSAP ticker
 * that drives Lenis and the camera — simply stops.
 *
 * `data-studio-stage` on <html> tells the CSS what the cinematic layout
 * shows: `pending` (stage coming — windows stay quiet), `live` (painting
 * behind the content, content sheets on) or `static` (the gate said no:
 * every window shows its framed still instead).
 */
export default function StudioDayLoader({ route }: StudioDayLoaderProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const routeKey = route.join(',')

  useEffect(() => {
    const host = hostRef.current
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
    // AmbientSeasonLoader): wait for `load`, then for idle.
    let idle: number | undefined
    let usedIdleCallback = false
    const schedule = () => {
      const go = () => {
        idle = undefined
        ready = true
        evaluate()
      }
      if (typeof window.requestIdleCallback === 'function') {
        usedIdleCallback = true
        idle = window.requestIdleCallback(go, { timeout: 2500 })
      } else {
        idle = window.setTimeout(go, 600)
      }
    }
    if (document.readyState === 'complete') schedule()
    else window.addEventListener('load', schedule, { once: true })

    const unsubscribe = env.subscribe(() => evaluate())
    cinematic.addEventListener('change', evaluate)
    fine.addEventListener('change', evaluate)

    return () => {
      disposed = true
      unsubscribe()
      cinematic.removeEventListener('change', evaluate)
      fine.removeEventListener('change', evaluate)
      window.removeEventListener('load', schedule)
      if (idle !== undefined) {
        if (usedIdleCallback) window.cancelIdleCallback(idle)
        else window.clearTimeout(idle)
      }
      sync(stage, false, async () => () => {})
      sync(lenis, false, async () => () => {})
      delete root.dataset.studioStage
    }
  }, [routeKey])

  return <div ref={hostRef} data-studio-stage-host aria-hidden="true" className="studio-stage" />
}
