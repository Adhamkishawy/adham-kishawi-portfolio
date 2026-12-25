'use client'

import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'

import { Link } from '@/i18n/navigation'
import { orbitFront, orbitPlace, orbitRest, orbitTurnTo } from '@/lib/work-orbit'

export type OrbitItem = { slug: string; title: string; cover?: string; category: string; year: string; demo: boolean }

interface WorkOrbitProps {
  items: OrbitItem[]
  isRtl: boolean
  labels: { next: string; previous: string; demo: string }
  /** The page's title and lead. */
  children: ReactNode
}

/** Until someone touches the ring it shows the next project this often. */
const SHOW_NEXT_MS = 5200

const placeStyle = (index: number, count: number, turn: number) => {
  const place = orbitPlace(index, count, turn)
  return {
    '--ox': place.x,
    '--oy': place.depth,
    '--os': place.scale,
    '--ol': place.light,
    zIndex: place.layer,
  } as CSSProperties
}

/**
 * The opening of the Work page (specs/011-work-orbit US1): Adham in his
 * studio, up to five projects circling him, in front and behind.
 *
 * - The server renders the resting ring: every project is a link in place,
 *   JavaScript or not. The picture never mirrors (`dir="ltr"` on the ring).
 * - Drag or flick it, use the two buttons, or Tab to a card: it always comes
 *   to rest with one project in front, named below.
 * - It shows the next one by itself until the first touch, and never while
 *   "Ambient motion" is off, under reduced motion, or out of view.
 */
export default function WorkOrbit({ items, isRtl, labels, children }: WorkOrbitProps) {
  const count = items.length
  const ring = useRef<HTMLUListElement>(null)
  const motion = useRef({ turn: 0, target: 0, frame: 0, still: false })
  const drag = useRef<{ x: number; turn: number; lastX: number; lastT: number; speed: number; moved: boolean } | null>(null)
  const [front, setFront] = useState(0)
  const [touched, setTouched] = useState(false)

  const paint = useCallback(() => {
    const { turn } = motion.current
    ring.current?.querySelectorAll<HTMLElement>('[data-orbit-card]').forEach((card, i) => {
      const place = orbitPlace(i, count, turn)
      card.style.setProperty('--ox', String(place.x))
      card.style.setProperty('--oy', String(place.depth))
      card.style.setProperty('--os', String(place.scale))
      card.style.setProperty('--ol', String(place.light))
      card.style.zIndex = String(place.layer)
    })
    setFront(orbitFront(turn, count))
  }, [count])

  const glide = useCallback(
    (target: number) => {
      const state = motion.current
      state.target = target
      if (state.still) {
        state.turn = target
        paint()
        return
      }
      if (state.frame) return
      let last = performance.now()
      const step = (now: number) => {
        const dt = Math.min(48, now - last)
        last = now
        // Settles softly and never overshoots.
        state.turn += (state.target - state.turn) * (1 - Math.exp(-dt / 210))
        if (Math.abs(state.target - state.turn) < 0.0008) {
          state.turn = state.target
          state.frame = 0
        } else state.frame = requestAnimationFrame(step)
        paint()
      }
      state.frame = requestAnimationFrame(step)
    },
    [paint],
  )

  const show = useCallback((index: number) => glide(orbitTurnTo(index, count, motion.current.target)), [count, glide])
  /** One place on: the next card comes from the reading direction's far side. */
  const move = (by: 1 | -1) => {
    setTouched(true)
    glide(motion.current.target - (by * Math.PI * 2) / count)
  }

  useEffect(() => {
    const state = motion.current
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => {
      state.still = query.matches
    }
    sync()
    query.addEventListener('change', sync)
    return () => {
      query.removeEventListener('change', sync)
      cancelAnimationFrame(state.frame)
      state.frame = 0
    }
  }, [])

  // Shows the projects one by one until the visitor takes over.
  useEffect(() => {
    if (touched) return
    let inView = false
    const watch = new IntersectionObserver((entries) => {
      inView = entries[0]?.isIntersecting ?? false
    })
    if (ring.current) watch.observe(ring.current)
    const timer = window.setInterval(() => {
      const paused = document.documentElement.dataset.ambientPaused === 'true'
      if (!inView || paused || document.hidden || motion.current.still) return
      glide(motion.current.target - (Math.PI * 2) / count)
    }, SHOW_NEXT_MS)
    return () => {
      watch.disconnect()
      window.clearInterval(timer)
    }
  }, [touched, count, glide])

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0) return
    setTouched(true)
    cancelAnimationFrame(motion.current.frame)
    motion.current.frame = 0
    drag.current = {
      x: event.clientX,
      turn: motion.current.turn,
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
    motion.current.target = motion.current.turn
    paint()
  }
  const onPointerUp = () => {
    const held = drag.current
    drag.current = null
    if (!held) return
    glide(held.moved ? orbitRest(motion.current.turn, held.speed, count) : orbitTurnTo(front, count, motion.current.turn))
  }

  const now = items[front]
  const Back = isRtl ? ArrowRight : ArrowLeft
  const Next = isRtl ? ArrowLeft : ArrowRight
  return (
    <div className="orbit" data-work-orbit="" data-orbit-dir={isRtl ? 'rtl' : 'ltr'}>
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
              <Link href={`/work/${item.slug}`} draggable={false} onFocus={() => show(i)} dir={isRtl ? 'rtl' : 'ltr'}>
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
        <p aria-live={touched ? 'polite' : 'off'}>
          <Link href={`/work/${now.slug}`} className="orbit-title">
            {now.title}
          </Link>
          <span>
            {now.demo ? `${labels.demo}, ` : ''}
            {now.category} <bdi>{now.year}</bdi>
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
