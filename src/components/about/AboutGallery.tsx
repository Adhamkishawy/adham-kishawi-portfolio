'use client'

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'

import { ease, galleryAt, galleryLength, galleryWayTo, PACE, strideFrame, WALK_FRAMES, type GalleryPlan } from '@/lib/gallery'
import { whenQuiet } from '@/lib/when-quiet'

/** The same condition lays the wall out in globals.css (`.about-gallery`). */
export const GALLERY_QUERY = '(min-width: 1024px) and (min-height: 560px) and (prefers-reduced-motion: no-preference)'

/** His painted poses: file, size, and the shadow of the same outline. */
const POSES = {
  frames: { src: '/studio/poses/frames.webp', width: 452, height: 1174, shadow: 'frames' },
  monitor: { src: '/studio/poses/monitor.webp', width: 480, height: 1174, shadow: 'monitor' },
  shelf: { src: '/studio/poses/shelf.webp', width: 545, height: 1179, shadow: 'shelf' },
  desk: { src: '/studio/adham-hero-figure.webp', width: 468, height: 1183, shadow: 'desk' },
} as const

export type GalleryLook = keyof typeof POSES

/** Slower than this (pixels a second) he has stopped. */
const STANDS = 26
/** He stands still this long before he settles into a pose. */
const SETTLE_MS = 170
/** What hangs on the wall may reach this far over its space (the skirting and the header are further). */
const SLACK = 16
/** The fastest he moves his feet; on a wild scroll he glides a little instead. */
const MAX_STRIDES = 1.9

interface AboutGalleryProps {
  children: ReactNode
}

/**
 * About as one long gallery wall (specs/012-room-objects T023): the page's own
 * scroll walks Adham along it, past the paintings of how a site is made, what he
 * works by, his experience and his books, up to an empty frame.
 *
 * Children are the parts of the wall in order; `data-look` on one is the pose he
 * takes when the visitor stops there. Without JavaScript, on small screens,
 * under reduced motion, and when a part is too tall for the wall (long texts,
 * large type), the parts simply stand under each other.
 *
 * `data-figure` keeps the small companion away.
 */
export default function AboutGallery({ children }: AboutGalleryProps) {
  const root = useRef<HTMLDivElement>(null)
  /** His frames are fetched once the page is quiet; until then he stays in the opening. */
  const [cast, setCast] = useState(false)

  useEffect(() => {
    if (!window.matchMedia(GALLERY_QUERY).matches) return
    return whenQuiet(() => setCast(true), { timeout: 2_500 })
  }, [])

  // Before the first paint: the page gets its real height, also for a restored scroll position.
  useLayoutEffect(() => {
    const node = root.current
    if (!node) return
    const media = window.matchMedia(GALLERY_QUERY)
    let stop: (() => void) | undefined
    const apply = () => {
      stop?.()
      stop = media.matches ? hang(node) : undefined
    }
    apply()
    media.addEventListener('change', apply)
    return () => {
      media.removeEventListener('change', apply)
      stop?.()
    }
  }, [cast])

  return (
    <div ref={root} className="about-gallery" data-gallery="">
      <div className="gallery-stage">
        <div className="gallery-track">
          <span aria-hidden="true" className="gallery-room" />
          {children}
        </div>
        {cast ? <Walker /> : null}
      </div>
    </div>
  )
}

/* eslint-disable @next/next/no-img-element -- painted figure and shadows, sized by CSS */
function Walker() {
  return (
    <div aria-hidden="true" dir="ltr" data-figure="" className="walker">
      <span className="walker-look walker-walk" data-pose="walk">
        <span className="about-cast about-cast-wall">
          <span className="walk-cell">
            <img src="/studio/scene/walk-shadow.webp" alt="" data-strip="" />
          </span>
        </span>
        <span className="about-cast about-cast-floor">
          <span className="walk-cell">
            <img src="/studio/scene/walk-shadow.webp" alt="" data-strip="" />
          </span>
        </span>
        <span className="walk-body">
          <img src="/studio/scene/walk.webp" alt="" data-strip="" draggable={false} />
        </span>
      </span>
      {Object.entries(POSES).map(([name, pose]) => (
        <span
          key={name}
          className="walker-look"
          data-pose={name}
          style={{ '--wide': pose.width / pose.height } as React.CSSProperties}
        >
          <span className="about-cast about-cast-wall">
            <img src={`/studio/scene/figure-${pose.shadow}-shadow.webp`} alt="" />
          </span>
          <span className="about-cast about-cast-floor">
            <img src={`/studio/scene/figure-${pose.shadow}-shadow.webp`} alt="" />
          </span>
          <span className="about-figure">
            <img src={pose.src} alt="" width={pose.width} height={pose.height} draggable={false} />
          </span>
        </span>
      ))}
    </div>
  )
}
/* eslint-enable @next/next/no-img-element */

/** Hangs the wall and lets the scroll walk along it. Returns how to take it down. */
function hang(root: HTMLElement): () => void {
  const stage = root.querySelector<HTMLElement>('.gallery-stage')!
  const track = root.querySelector<HTMLElement>('.gallery-track')!
  const walker = root.querySelector<HTMLElement>('.walker')
  const looks = Array.from(root.querySelectorAll<HTMLElement>('.walker-look'))
  const strips = Array.from(root.querySelectorAll<HTMLElement>('[data-strip]'))
  const parts = Array.from(track.children).filter((part): part is HTMLElement => 'part' in (part as HTMLElement).dataset)
  const windows = Array.from(track.querySelectorAll<HTMLElement>('[data-depth] img'))
  const rtl = getComputedStyle(root).direction === 'rtl'
  /** Forward along the wall, on the screen. */
  const forward = rtl ? -1 : 1

  let plan: GalleryPlan = { view: 1, wall: 1, rest: 0, end: 0 }
  let zones: { from: number; look: string }[] = []
  let depths: number[] = []
  let figure = 1
  let top = 0
  let way = -1
  let him = 0
  let walked = 0
  let shown = ''
  let stillFor = SETTLE_MS
  let last = 0
  let frame = 0

  /** A point on the wall, from a rectangle on the screen. */
  const along = (rect: DOMRect) => {
    const wall = track.getBoundingClientRect()
    return rtl ? wall.right - rect.right : rect.left - wall.left
  }
  const target = () => (window.scrollY - top) * PACE

  const measure = () => {
    delete root.dataset.flat
    const view = stage.clientWidth
    const too = parts.some((part) => {
      const room = part.getBoundingClientRect()
      return Array.from(part.querySelectorAll('[data-fit], :scope > :not([aria-hidden]):not(.sr-only)')).some((piece) => {
        const { top, bottom } = piece.getBoundingClientRect()
        return bottom > room.bottom + SLACK || top < room.top - SLACK
      })
    })
    if (too) {
      // A part does not fit on the wall: the plain page shows everything.
      root.dataset.flat = ''
      cancelAnimationFrame(frame)
      frame = 0
      root.style.removeProperty('--run')
      track.style.removeProperty('transform')
      delete root.dataset.walking
      return
    }
    const still = track.querySelector('.about-figure')
    const box = still?.getBoundingClientRect()
    const frameBox = track.querySelector('[data-last]')?.getBoundingClientRect()
    figure = box?.height || stage.clientHeight * 0.7
    const wall = track.scrollWidth
    plan = {
      view,
      wall,
      rest: box ? along(box) + box.width / 2 : view / 2,
      end: frameBox ? along(frameBox) - figure * 0.3 : 0,
    }
    zones = parts.map((part) => ({ from: along(part.getBoundingClientRect()), look: part.dataset.look ?? 'desk' }))
    depths = windows.map((img) => {
      const pane = img.parentElement!.getBoundingClientRect()
      return along(pane) + pane.width / 2
    })
    // It starts under the header, above the page's first pixel: the visit still begins at scroll 0.
    const start = root.getBoundingClientRect().top + window.scrollY
    top = Math.max(0, start)
    root.style.setProperty('--run', `${Math.ceil(galleryLength(plan) / PACE + top - start)}px`)
    way = -1
    queue()
  }

  const show = (look: string, face: number) => {
    const key = look + face
    if (key === shown) return
    shown = key
    for (const el of looks) {
      if (el.dataset.pose !== look) delete el.dataset.on
      else {
        el.dataset.on = ''
        el.style.setProperty('--face', String(face))
      }
    }
  }

  const paint = (now: number) => {
    frame = 0
    const ms = last ? Math.min(64, now - last) : 16
    const goal = Math.min(Math.max(0, target()), galleryLength(plan))
    const first = way < 0
    const next = first || Math.abs(goal - way) < 0.4 ? goal : way + (goal - way) * ease(ms)
    const at = galleryAt(plan, next)
    const step = first ? 0 : at.him - him
    way = next
    him = at.him
    last = now

    const x = -at.passed * forward
    track.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`
    windows.forEach((img, i) => {
      const from = (depths[i] - at.passed) / plan.view - 0.5
      // Only what is near the window onto the wall.
      if (Math.abs(from) < 0.9) img.style.transform = `translate3d(${(from * 7 * forward).toFixed(2)}%, 0, 0)`
    })

    if (walker) {
      const screen = at.him - at.passed
      walker.style.transform = `translate3d(${(rtl ? plan.view - screen : screen).toFixed(2)}px, 0, 0)`
      const speed = (Math.abs(step) / ms) * 1000
      if (speed > STANDS) {
        stillFor = 0
        walked += Math.min(Math.abs(step), (figure * 0.5 * MAX_STRIDES * ms) / 1000)
        const cell = strideFrame(walked, figure)
        for (const strip of strips) strip.style.transform = `translate3d(${(-100 * cell) / WALK_FRAMES}%, 0, 0)`
        show('walk', step > 0 ? forward : -forward)
      } else {
        stillFor += ms
        if (stillFor >= SETTLE_MS) {
          const ahead = him + figure * 0.5
          const zone = zones.filter(({ from }) => from <= ahead).at(-1) ?? zones[0]
          const look = zone?.look ?? 'desk'
          // Only the pose seen from behind turns to what he looks at; in the opening that is his photo, on his right.
          show(look, look === 'frames' && zone !== zones[0] ? forward : 1)
        }
      }
      if (!('walking' in root.dataset)) root.dataset.walking = ''
    }
    if (way !== goal || stillFor < SETTLE_MS) queue()
    else last = 0
  }
  const queue = () => {
    if (!frame && !('flat' in root.dataset)) frame = requestAnimationFrame(paint)
  }

  /** Brings something on the wall into the window: a link to a part, or the keyboard. */
  const goTo = (el: Element) => {
    window.scrollTo({ top: top + galleryWayTo(plan, along(el.getBoundingClientRect())) / PACE, behavior: 'instant' })
  }
  const onHash = () => {
    const id = decodeURIComponent(window.location.hash.slice(1))
    const part = id ? document.getElementById(id) : null
    if (part && track.contains(part) && !('flat' in root.dataset)) goTo(part)
  }
  const onFocus = (event: FocusEvent) => {
    if ('flat' in root.dataset) return
    const el = event.target as Element
    const rect = el.getBoundingClientRect()
    if (rect.left < 0 || rect.right > plan.view || Math.abs(window.scrollY - top - way / PACE) > plan.view) goTo(el)
  }
  // Sideways on a trackpad or with a finger is along the wall too.
  const onWheel = (event: WheelEvent) => {
    if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return
    window.scrollBy({ top: (event.deltaX * forward) / PACE, behavior: 'instant' })
  }
  let finger = 0
  const onTouchStart = (event: TouchEvent) => {
    finger = event.touches[0].clientX
  }
  const onTouchMove = (event: TouchEvent) => {
    const { clientX } = event.touches[0]
    window.scrollBy({ top: ((finger - clientX) * forward) / PACE, behavior: 'instant' })
    finger = clientX
  }

  measure()
  onHash()
  const sizes = new ResizeObserver(() => measure())
  sizes.observe(stage)
  for (const part of parts) sizes.observe(part)
  window.addEventListener('scroll', queue, { passive: true })
  window.addEventListener('hashchange', onHash)
  stage.addEventListener('focusin', onFocus)
  stage.addEventListener('wheel', onWheel, { passive: true })
  stage.addEventListener('touchstart', onTouchStart, { passive: true })
  stage.addEventListener('touchmove', onTouchMove, { passive: true })

  return () => {
    cancelAnimationFrame(frame)
    sizes.disconnect()
    window.removeEventListener('scroll', queue)
    window.removeEventListener('hashchange', onHash)
    stage.removeEventListener('focusin', onFocus)
    stage.removeEventListener('wheel', onWheel)
    stage.removeEventListener('touchstart', onTouchStart)
    stage.removeEventListener('touchmove', onTouchMove)
    track.style.removeProperty('transform')
    windows.forEach((img) => img.style.removeProperty('transform'))
    root.style.removeProperty('--run')
    delete root.dataset.walking
    delete root.dataset.flat
  }
}
