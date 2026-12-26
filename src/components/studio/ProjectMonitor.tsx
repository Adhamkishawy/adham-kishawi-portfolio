'use client'

import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type PointerEvent } from 'react'

import { Link } from '@/i18n/navigation'

export type MonitorProject = {
  slug: string
  title: string
  line: string
  category: string
  year: string
  metric?: { value: string; label: string }
  cover?: { src: string; alt: string }
}

export type MonitorTexts = { open: string; next: string; previous: string; pick: string }

/** The way to every project, as the last thing on the dock. */
export type MonitorAll = { href: string; label: string }

interface ProjectMonitorProps {
  projects: MonitorProject[]
  isRtl: boolean
  texts: MonitorTexts
  all: MonitorAll
}

/** True once React runs in the browser; the server markup keeps every project reachable. */
const never = () => () => {}
const inBrowser = () => true
const onServer = () => false

/** Past this part of the screen's width a project let go is pulled away. */
const LET_GO = 0.16

/**
 * His computer (specs/012-room-objects US2), with the painted one's exact
 * proportions so it covers it (studio-scene.ts, DESK_MONITOR). On its screen
 * one project is open in a window, its picture whole and its story beside it;
 * the dock under it holds the others. Pulled by hand the picture gives like
 * liquid and the next one flows in; the dock and the arrow keys do the same.
 *
 * Heading, computer and dock always fit the window's height together
 * (globals.css `.pc`). Every project is in the server markup: without
 * JavaScript they stand one under the other; with it they share the screen,
 * and the ones not shown leave the tab order. On phones the story stands
 * under the computer.
 */
export default function ProjectMonitor({ projects, isRtl, texts, all }: ProjectMonitorProps) {
  const count = projects.length
  const [current, setCurrent] = useState(0)
  const ready = useSyncExternalStore(never, inBrowser, onServer)
  const glass = useRef<HTMLUListElement>(null)
  const flow = useRef<SVGFEDisplacementMapElement>(null)
  const pull = useRef<{ x: number; dx: number; moved: boolean } | null>(null)
  const settle = useRef(0)
  const still = useRef(false)

  useEffect(() => {
    still.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    return () => cancelAnimationFrame(settle.current)
  }, [])

  /** How far the picture is pulled (-1 … 1) and how liquid it is (0 … 1). */
  const paint = useCallback((offset: number, liquid: number) => {
    const node = glass.current
    if (!node) return
    node.style.setProperty('--pull', offset.toFixed(4))
    flow.current?.setAttribute('scale', (liquid * 130).toFixed(1))
    if (liquid > 0.004) node.dataset.liquid = ''
    else delete node.dataset.liquid
  }, [])

  const run = useCallback(
    (from: number, to: number, ms: number, wave: (t: number) => number, done?: () => void) => {
      cancelAnimationFrame(settle.current)
      if (still.current) {
        paint(0, 0)
        done?.()
        return
      }
      const start = performance.now()
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / ms)
        const eased = 1 - (1 - t) ** 3
        paint(from + (to - from) * eased, wave(t))
        if (t < 1) settle.current = requestAnimationFrame(step)
        else done?.()
      }
      settle.current = requestAnimationFrame(step)
    },
    [paint],
  )

  /** `side`: 1 when the new project comes in from the right. */
  const show = useCallback(
    (index: number, side: 1 | -1, from = 0) => {
      const next = ((index % count) + count) % count
      if (next === current) {
        run(from, 0, 420, (t) => Math.abs(from) * (1 - t))
        return
      }
      const strength = Math.min(1, 0.35 + Math.abs(from))
      run(from, -side, 260, (t) => strength * (0.4 + 0.6 * t), () => {
        setCurrent(next)
        run(side * 0.55, 0, 620, (t) => 0.8 * (1 - t) ** 2)
      })
    },
    [count, current, run],
  )

  const forward = isRtl ? -1 : 1
  const move = (by: 1 | -1) => show(current + by, (by * forward) as 1 | -1)

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    move(event.key === (isRtl ? 'ArrowLeft' : 'ArrowRight') ? 1 : -1)
  }

  const onPointerDown = (event: PointerEvent<HTMLUListElement>) => {
    if (count < 2 || event.button !== 0 || (event.target as Element).closest('a')) return
    cancelAnimationFrame(settle.current)
    pull.current = { x: event.clientX, dx: 0, moved: false }
  }
  const onPointerMove = (event: PointerEvent<HTMLUListElement>) => {
    const held = pull.current
    if (!held) return
    held.dx = (event.clientX - held.x) / Math.max(1, event.currentTarget.clientWidth)
    if (!held.moved && Math.abs(held.dx) > 0.01) {
      held.moved = true
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    if (held.moved) paint(held.dx, Math.min(1, Math.abs(held.dx) * 1.9))
  }
  const onPointerUp = () => {
    const held = pull.current
    pull.current = null
    if (!held?.moved) return
    if (Math.abs(held.dx) < LET_GO) show(current, 1, held.dx)
    else {
      const side = held.dx < 0 ? 1 : -1
      show(current + side * forward, side, held.dx)
    }
  }

  const Back = isRtl ? ArrowRight : ArrowLeft
  const Next = isRtl ? ArrowLeft : ArrowRight
  return (
    <div className="pc">
      <div data-room-anchor="" aria-hidden="true" dir="ltr" className="pc-shell">
        <span className="pc-chin">AK</span>
      </div>
      <svg aria-hidden="true" focusable="false" width="0" height="0" className="absolute">
        <filter id="liquid" x="-12%" y="-12%" width="124%" height="124%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.006 0.011" numOctaves={2} seed={8} result="water" />
          <feDisplacementMap ref={flow} in="SourceGraphic" in2="water" scale={0} xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <ul
        ref={glass}
        className="glass"
        data-ready={ready ? '' : undefined}
        data-many={count > 1 ? '' : undefined}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {projects.map((project, i) => (
          <li key={project.slug} data-current={i === current ? '' : undefined} inert={ready && i !== current}>
            <article>
              <div dir="ltr" className="glass-cover">
                {project.cover ? (
                  // eslint-disable-next-line @next/next/no-img-element -- dashboard picture, sized by CSS
                  <img src={project.cover.src} alt={project.cover.alt} data-project-cover="" loading="lazy" decoding="async" draggable={false} />
                ) : null}
              </div>
              <div className="glass-card">
                <h3>
                  <Link href={`/work/${project.slug}`}>{project.title}</Link>
                </h3>
                <p>{project.line}</p>
                {project.metric ? (
                  <p className="glass-metric">
                    <strong>
                      <bdi>{project.metric.value}</bdi>
                    </strong>{' '}
                    {project.metric.label}
                  </p>
                ) : null}
                <p className="glass-foot">
                  <span aria-hidden="true">{texts.open}</span>
                  <span>
                    {project.category} <bdi>{project.year}</bdi>
                  </span>
                </p>
              </div>
            </article>
          </li>
        ))}
      </ul>
      <div className="dock">
        {count > 1 ? (
          <div className="dock-projects" role="group" aria-label={texts.pick} onKeyDown={onKeyDown}>
            <button type="button" className="dock-step" onClick={() => move(-1)}>
              <Back aria-hidden="true" className="size-5" />
              <span className="sr-only">{texts.previous}</span>
            </button>
            {projects.map((project, i) => (
              <button
                key={project.slug}
                type="button"
                className="dock-app"
                aria-pressed={i === current}
                onClick={() => show(i, ((i > current ? 1 : -1) * forward) as 1 | -1)}
              >
                {project.cover ? (
                  // eslint-disable-next-line @next/next/no-img-element -- dashboard picture, sized by CSS
                  <img src={project.cover.src} alt="" loading="lazy" decoding="async" draggable={false} />
                ) : null}
                <span className="dock-name">{project.title}</span>
              </button>
            ))}
            <button type="button" className="dock-step" onClick={() => move(1)}>
              <Next aria-hidden="true" className="size-5" />
              <span className="sr-only">{texts.next}</span>
            </button>
          </div>
        ) : null}
        <Link href={all.href} className="dock-all">
          {all.label}
        </Link>
      </div>
    </div>
  )
}
