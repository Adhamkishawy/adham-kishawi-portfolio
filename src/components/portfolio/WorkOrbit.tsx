'use client'

import { ArrowLeft, ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'

import { orbitCruise, orbitFront, orbitPlace, orbitRest, orbitThrow, orbitTurnTo } from '@/lib/work-orbit'

/** `href` is the full address with its language, made on the server. */
export type OrbitItem = { slug: string; href: string; title: string; cover?: string; category: string; year: string; demo: boolean }

interface WorkOrbitProps {
  items: OrbitItem[]
  isRtl: boolean
  labels: { next: string; previous: string; demo: string }
  /** The page's title and lead. */
  children: ReactNode
}

/** After a project was asked for by name, button or key, the ring waits this long before it turns on. */
const HOLD_MS = 4200
/** The ring arrives already turning (radians per ms) and slows into its own pace. */
const ARRIVING = -0.0062
/** Time constants (ms): a glide to one project, slowing down, stopping for the pointer, gathering speed. */
const GLIDE = 210
const SLOW = 620
const STOP = 150
const GATHER = 900

const placeStyle = (index: number, count: number, turn: number) => {
  const place = orbitPlace(index, count, turn)
  return {
    '--ox': place.x,
    '--oy': place.y,
    '--os': place.scale,
    '--ot': `${place.tilt}deg`,
    '--ol': place.light,
    zIndex: place.layer,
  } as CSSProperties
}

/** Free to turn by itself: seen, allowed by the visitor's settings and by the header's motion switch. */
function canTurn(state: Motion): boolean {
  return state.inView && !state.still && document.documentElement.dataset.ambientPaused !== 'true'
}

type Motion = {
  turn: number
  /** Radians per ms while the ring turns freely. */
  speed: number
  /** Which way it turns by itself: the way it was last thrown. */
  way: 1 | -1
  /** Gliding to this turn, or null when free. */
  target: number | null
  /** No turning on before this time. */
  holdUntil: number
  /** The pointer is on a project, or focus is: it stands still for them. */
  watched: boolean
  held: boolean
  inView: boolean
  still: boolean
  frame: number
  last: number
}

/**
 * The opening of the Work page (specs/011-work-orbit US1): Adham in his
 * studio, up to five projects circling him, in front and behind.
 *
 * - The server renders the resting ring: every project is a link in place,
 *   JavaScript or not. The picture never mirrors (`dir="ltr"` on the ring).
 * - It turns by itself, all the time, lingering on each project as it comes
 *   to the front (named below). It stands still under the pointer or focus.
 * - Throw it and it runs on, then falls back into its own pace. The two
 *   buttons and Tab bring one project to the front; it waits there a while.
 * - While "Ambient motion" is off, under reduced motion or out of view it
 *   does not turn, and always rests with one project in front.
 */
export default function WorkOrbit({ items, isRtl, labels, children }: WorkOrbitProps) {
  const count = items.length
  const ring = useRef<HTMLUListElement>(null)
  const motion = useRef<Motion>({
    turn: 0, speed: ARRIVING, way: -1, target: null, holdUntil: 0,
    watched: false, held: false, inView: false, still: false, frame: 0, last: 0,
  })
  const drag = useRef<{ x: number; turn: number; lastX: number; lastT: number; speed: number; moved: boolean } | null>(null)
  const [front, setFront] = useState(0)
  /** A project was asked for: its name is announced, unlike the ones passing by. */
  const [asked, setAsked] = useState(false)

  const paint = useCallback(() => {
    const { turn } = motion.current
    ring.current?.querySelectorAll<HTMLElement>('[data-orbit-card]').forEach((card, i) => {
      const place = orbitPlace(i, count, turn)
      card.style.setProperty('--ox', String(place.x))
      card.style.setProperty('--oy', String(place.y))
      card.style.setProperty('--os', String(place.scale))
      card.style.setProperty('--ot', `${place.tilt}deg`)
      card.style.setProperty('--ol', String(place.light))
      card.style.zIndex = String(place.layer)
    })
    setFront(orbitFront(turn, count))
  }, [count])

  /** One loop for everything that moves; it ends itself when nothing does. */
  const wake = useCallback(() => {
    const state = motion.current
    if (state.frame || state.held) return
    state.last = performance.now()
    const step = (now: number) => {
      state.frame = 0
      const dt = Math.min(48, Math.max(0, now - state.last))
      state.last = now
      const free = canTurn(state)
      if (state.target === null && !free) state.target = orbitTurnTo(orbitFront(state.turn, count), count, state.turn)
      if (state.target !== null) {
        // Settles softly and never overshoots.
        state.turn += (state.target - state.turn) * (1 - Math.exp(-dt / GLIDE))
        state.speed = 0
        if (Math.abs(state.target - state.turn) < 0.0008) {
          state.turn = state.target
          state.target = null
          if (!free) {
            paint()
            return
          }
        }
      } else {
        const waits = state.watched || now < state.holdUntil
        const goal = waits ? 0 : state.way * orbitCruise(state.turn, count)
        const ease = state.watched ? STOP : Math.abs(goal) < Math.abs(state.speed) ? SLOW : GATHER
        state.speed += (goal - state.speed) * (1 - Math.exp(-dt / ease))
        state.turn += state.speed * dt
      }
      paint()
      state.frame = requestAnimationFrame(step)
    }
    state.frame = requestAnimationFrame(step)
  }, [count, paint])

  const glide = useCallback(
    (target: number) => {
      const state = motion.current
      state.target = target
      state.holdUntil = performance.now() + HOLD_MS
      setAsked(true)
      if (state.still) {
        state.turn = target
        state.target = null
        paint()
      } else wake()
    },
    [paint, wake],
  )

  const show = (index: number) => glide(orbitTurnTo(index, count, motion.current.target ?? motion.current.turn))
  /** One place on: the next card comes from the reading direction's far side. */
  const move = (by: 1 | -1) => {
    const { target, turn } = motion.current
    motion.current.way = by === 1 ? -1 : 1
    glide(orbitTurnTo(orbitFront(target ?? turn, count) + by, count, target ?? turn))
  }

  useEffect(() => {
    const state = motion.current
    const root = document.documentElement
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => {
      state.still = query.matches
      if (canTurn(state)) wake()
    }
    sync()
    query.addEventListener('change', sync)
    const switched = new MutationObserver(sync)
    switched.observe(root, { attributes: true, attributeFilter: ['data-ambient-paused'] })
    const watch = new IntersectionObserver((entries) => {
      state.inView = entries[entries.length - 1]?.isIntersecting ?? false
      sync()
    })
    if (ring.current) watch.observe(ring.current)
    return () => {
      query.removeEventListener('change', sync)
      switched.disconnect()
      watch.disconnect()
      cancelAnimationFrame(state.frame)
      state.frame = 0
    }
  }, [wake])

  const watched = (on: boolean) => {
    motion.current.watched = on
  }

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0) return
    const state = motion.current
    cancelAnimationFrame(state.frame)
    Object.assign(state, { frame: 0, held: true, target: null, speed: 0 })
    drag.current = {
      x: event.clientX,
      turn: state.turn,
      lastX: event.clientX,
      lastT: event.timeStamp,
      speed: 0,
      moved: false,
    }
  }
  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const held = drag.current
    if (!held) return
    const half = (ring.current?.clientWidth ?? 800) * 0.4
    const dx = event.clientX - held.x
    if (!held.moved && Math.abs(dx) > 6) {
      held.moved = true
      // Captured, the click that ends the drag goes to the stage, not to a project.
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    if (!held.moved) return
    const dt = Math.max(1, event.timeStamp - held.lastT)
    held.speed = 0.6 * held.speed + (0.4 * (event.clientX - held.lastX)) / half / dt
    held.lastX = event.clientX
    held.lastT = event.timeStamp
    motion.current.turn = held.turn + dx / half
    paint()
  }
  const onPointerUp = (event: PointerEvent<HTMLElement>) => {
    const held = drag.current
    const state = motion.current
    drag.current = null
    state.held = false
    if (!held) return
    if (event.timeStamp - held.lastT > 120) held.speed = 0
    if (!held.moved) {
      // A press on its own only stops it for the click.
      if (canTurn(state)) wake()
      return
    }
    if (canTurn(state)) {
      state.speed = orbitThrow(held.speed)
      state.way = held.speed > 0 || (held.speed === 0 && state.way > 0) ? 1 : -1
      state.holdUntil = 0
      state.watched = false
      setAsked(false)
      wake()
    } else glide(orbitRest(state.turn, held.speed, count))
  }

  const now = items[front]
  const Back = isRtl ? ArrowRight : ArrowLeft
  const Next = isRtl ? ArrowLeft : ArrowRight
  return (
    <div className="orbit" data-work-orbit="" data-orbit-dir={isRtl ? 'rtl' : 'ltr'}>
      {/* The wall is a CSS background, which a browser finds only after the style sheet. */}
      <link rel="preload" as="image" href="/studio/scene/wall-hung-sm.webp" media="(max-width: 767px)" fetchPriority="high" />
      <link rel="preload" as="image" href="/studio/scene/wall-hung.webp" media="(min-width: 768px)" fetchPriority="high" />
      <div className="orbit-copy">{children}</div>
      <div
        className="orbit-stage"
        dir="ltr"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div aria-hidden="true" className="orbit-room">
          <span className="orbit-wall" />
          <span className="orbit-floor" />
        </div>
        <ul ref={ring} className="orbit-ring">
          <li aria-hidden="true" className="orbit-adham" data-figure="">
            {/* eslint-disable-next-line @next/next/no-img-element -- painted figure, sized by CSS */}
            <img src="/studio/poses/monitor.webp" alt="" width={480} height={1174} draggable={false} />
          </li>
          {items.map((item, i) => (
            <li key={item.slug} data-orbit-card="" data-front={i === front ? '' : undefined} className="orbit-card" style={placeStyle(i, count, 0)}>
              <Link
                href={item.href}
                draggable={false}
                dir={isRtl ? 'rtl' : 'ltr'}
                onFocus={() => {
                  // A press focuses too, but it already points at what it wants.
                  if (drag.current) return
                  watched(true)
                  show(i)
                }}
                onBlur={() => watched(false)}
                onPointerEnter={(event) => event.pointerType === 'mouse' && watched(true)}
                onPointerLeave={() => watched(false)}
              >
                {item.cover ? (
                  // eslint-disable-next-line @next/next/no-img-element -- dashboard picture, sized by CSS
                  <img src={item.cover} alt="" draggable={false} decoding="async" />
                ) : (
                  <span aria-hidden="true" className="orbit-blank" />
                )}
                <span className="sr-only">{item.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div className="orbit-now">
        <button type="button" onClick={() => move(-1)}>
          <Back aria-hidden="true" className="size-5" />
          <span className="sr-only">{labels.previous}</span>
        </button>
        {/* The name stands still while it is about to be pressed. */}
        <p
          aria-live={asked ? 'polite' : 'off'}
          onPointerEnter={(event) => event.pointerType === 'mouse' && watched(true)}
          onPointerLeave={() => watched(false)}
          onFocus={() => watched(true)}
          onBlur={() => watched(false)}
        >
          <span key={now.slug} className="orbit-name">
            <Link href={now.href} className="orbit-title">
              {now.title}
            </Link>
            <span>
              {now.demo ? `${labels.demo}, ` : ''}
              {now.category} <bdi>{now.year}</bdi>
            </span>
          </span>
        </p>
        <button type="button" onClick={() => move(1)}>
          <Next aria-hidden="true" className="size-5" />
          <span className="sr-only">{labels.next}</span>
        </button>
      </div>
    </div>
  )
}
