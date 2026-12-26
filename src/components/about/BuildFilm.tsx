'use client'

import { useEffect, useRef, type ReactNode } from 'react'

import { filmLine, filmPosition, filmShot } from '@/lib/build-film'

/** The four paintings, and the point where the ink of each one starts to spread. */
const SHOTS = [
  { src: '/studio/comic/inset-sketch.webp', width: 1024, height: 1024, at: '50% 50%' },
  { src: '/studio/comic/panel-desk.webp', width: 1248, height: 832, at: '46% 52%' },
  { src: '/studio/comic/inset-keyboard.webp', width: 1024, height: 1024, at: '52% 82%' },
  { src: '/studio/comic/panel-night.webp', width: 1248, height: 832, at: '66% 42%' },
] as const

interface BuildFilmProps {
  lines: readonly string[]
  children?: ReactNode
}

/**
 * How a site is made, in four paintings (specs/012-room-objects T022): the page's
 * own scroll soaks each one into the one before, like ink into paper, while the
 * line under it changes. No scroll box inside the page.
 *
 * Without JavaScript and under reduced motion the four stand side by side with
 * their lines (globals.css → `.film`).
 */
export default function BuildFilm({ lines, children }: BuildFilmProps) {
  const track = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const node = track.current
    if (!node || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const shots = Array.from(node.querySelectorAll<HTMLElement>('.film-shot'))
    const texts = Array.from(node.querySelectorAll<HTMLElement>('.film-line'))
    const ink = node.querySelector<HTMLElement>('.film-ink')
    let frame = 0
    let last = -1
    const paint = () => {
      frame = 0
      const rect = node.getBoundingClientRect()
      const scrolled = -rect.top / Math.max(1, rect.height - window.innerHeight)
      const position = filmPosition(scrolled, shots.length)
      if (position === last) return
      last = position
      shots.forEach((shot, i) => {
        const { soak, scale } = filmShot(position, i)
        // A picture wholly covered by the next one is not painted.
        const covered = i < shots.length - 1 && filmShot(position, i + 1).soak >= 1
        shot.style.visibility = soak > 0 && !covered ? 'visible' : 'hidden'
        if (i > 0) shot.style.setProperty('--soak', soak.toFixed(4))
        if (soak >= 1) shot.dataset.dry = ''
        else delete shot.dataset.dry
        const img = shot.firstElementChild as HTMLElement
        img.style.transform = `scale(${scale.toFixed(4)})`
      })
      const line = filmLine(position, texts.length)
      texts.forEach((text, i) => {
        if (i === line) text.dataset.on = ''
        else delete text.dataset.on
      })
      if (ink) ink.style.transform = `scaleX(${((position + 0.12) / (shots.length - 1 + 0.12)).toFixed(4)})`
    }
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(paint)
    }
    const near = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        window.addEventListener('scroll', queue, { passive: true })
        queue()
      } else window.removeEventListener('scroll', queue)
    })
    near.observe(node)
    window.addEventListener('resize', queue)
    paint()
    return () => {
      cancelAnimationFrame(frame)
      near.disconnect()
      window.removeEventListener('scroll', queue)
      window.removeEventListener('resize', queue)
    }
  }, [])

  return (
    <div ref={track} className="film">
      <div className="film-stage">
        <ol className="film-steps">
          {SHOTS.map((shot, i) => (
            <li key={shot.src}>
              <span className="film-shot" style={{ '--at': shot.at } as React.CSSProperties}>
                {/* eslint-disable-next-line @next/next/no-img-element -- painting, sized by CSS; the line beside it says what it shows */}
                <img src={shot.src} width={shot.width} height={shot.height} alt="" loading="lazy" decoding="async" />
              </span>
              <p className="film-line" data-on={i === 0 ? '' : undefined}>
                {lines[i]}
              </p>
            </li>
          ))}
        </ol>
        <div className="film-foot">
          <span aria-hidden="true" className="film-ink" />
          {children}
        </div>
      </div>
    </div>
  )
}
