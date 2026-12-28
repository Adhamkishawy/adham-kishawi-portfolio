'use client'

import dynamic from 'next/dynamic'
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent } from 'react'

import { subscribeShow } from '@/lib/companion-show'
import { spineTitle, volumeStyle, type BookVolume, type Shelf, type ShelfProject, type Volume } from '@/lib/bookcase'
import { buildWorkHref } from '@/lib/work-filters'

import type { BookcaseTexts } from './bookcase-texts'

// The open book and its demos load with the first book taken out.
const OpenBook = dynamic(() => import('./OpenBook'), { ssr: false })

interface HomeBookcaseProps {
  shelves: Shelf[]
  books: BookVolume[]
  /** All published projects (the data pop-up looks through them). */
  projects: ShelfProject[]
  locale: 'en' | 'ar'
  texts: BookcaseTexts
}

/** Painted things on the skills shelf (scripts/prepare-library.py), with the height each stands at. */
const Thing = ({ name, width, height, rem }: { name: string; width: number; height: number; rem: number }) => (
  <li aria-hidden="true" className="contents">
    {/* eslint-disable-next-line @next/next/no-img-element -- static art, sized by CSS */}
    <img
      src={`/studio/near/shelf-${name}.webp`}
      alt=""
      width={width}
      height={height}
      loading="lazy"
      decoding="async"
      className="case-thing"
      style={{ '--thing': `${rem}rem` } as CSSProperties}
    />
  </li>
)

/**
 * The Home `shelf` station (specs/010-into-the-painting US2): his skills and
 * his real books on shelves cut from the painted bookcase. A chosen book
 * slides out and opens in front of the visitor (OpenBook).
 *
 * - Server-rendered: without JavaScript every skill is a link to the work
 *   done with it, and every book's title and author can be read.
 * - One tab stop: arrows move along the shelves (left and right follow the
 *   reading direction), up and down go to the shelf above or below, Home and
 *   End to the ends.
 */
export default function HomeBookcase({ shelves, books, projects, locale, texts }: HomeBookcaseProps) {
  const spines = useRef<Array<HTMLElement | null>>([])
  const [ready, setReady] = useState(false)
  const [active, setActive] = useState(0)
  const [open, setOpen] = useState<{ volume: Volume; from: DOMRect } | null>(null)
  const isRtl = locale === 'ar'
  const total = shelves.reduce((sum, shelf) => sum + shelf.volumes.length, 0) + books.length

  useEffect(() => setReady(true), [])

  // Seen for the first time, the books rise one after another, as if a finger ran along them; one stays
  // half out until the visitor has opened any. That is how they know these can be taken.
  const root = useRef<HTMLDivElement>(null)
  const [offered, setOffered] = useState(false)
  useEffect(() => {
    const shelf = root.current
    if (!shelf || typeof IntersectionObserver !== 'function') return
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        seen.disconnect()
        setOffered(true)
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
        spines.current.forEach((spine, i) =>
          spine?.animate([{ transform: 'none' }, { transform: 'translateY(-0.7rem)' }, { transform: 'none' }], {
            duration: 640,
            delay: 200 + i * 34,
            easing: 'cubic-bezier(0.45, 0, 0.2, 1)',
          }),
        )
      },
      { threshold: 0.45 },
    )
    seen.observe(shelf)
    return () => seen.disconnect()
  }, [])
  const skillCount = shelves.reduce((sum, { volumes }) => sum + volumes.length, 0)

  // The spine is hidden while its book is out, so the dialog cannot hand focus
  // back by itself: do it once the book stands on the shelf again.
  const taken = useRef<HTMLElement | null>(null)
  useEffect(() => {
    if (open || !taken.current) return
    taken.current.focus({ preventScroll: true })
    taken.current = null
  }, [open])

  const take = (volume: Volume, spine: HTMLElement) => {
    taken.current = spine
    setOffered(false)
    setOpen({ volume, from: spine.getBoundingClientRect() })
  }

  // The companion brought the visitor here for one skill: he takes its book down.
  useEffect(
    () =>
      subscribeShow('skill', (slug) => {
        const volumes = shelves.flatMap((shelf) => shelf.volumes)
        const at = volumes.findIndex((volume) => volume.id === slug)
        const spine = spines.current[at]
        if (at < 0 || !spine) return
        taken.current = spine
        setActive(at)
        setOffered(false)
        setOpen({ volume: volumes[at], from: spine.getBoundingClientRect() })
      }),
    [shelves],
  )

  /** The nearest spine on the next row up (-1) or down (1). */
  const acrossRows = (from: number, direction: 1 | -1) => {
    const rects = spines.current.slice(0, total).map((spine) => spine?.getBoundingClientRect())
    const here = rects[from]
    if (!here) return from
    // A book that is rising or pulled forward still stands on its shelf: rows are a good part of a book apart.
    const apart = here.height * 0.4
    const beyond = rects.flatMap((rect) => (rect ? [(rect.bottom - here.bottom) * direction] : [])).filter((d) => d > apart)
    if (beyond.length === 0) return from
    const target = here.bottom + Math.min(...beyond) * direction
    let best = from
    let distance = Infinity
    rects.forEach((rect, i) => {
      if (!rect || Math.abs(rect.bottom - target) > apart) return
      const d = Math.abs(rect.left + rect.width / 2 - here.left - here.width / 2)
      if (d < distance) [best, distance] = [i, d]
    })
    return best
  }

  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const moves: Record<string, () => number> = {
      [isRtl ? 'ArrowLeft' : 'ArrowRight']: () => index + 1,
      [isRtl ? 'ArrowRight' : 'ArrowLeft']: () => index - 1,
      ArrowDown: () => acrossRows(index, 1),
      ArrowUp: () => acrossRows(index, -1),
      Home: () => 0,
      End: () => total - 1,
    }
    const move = moves[event.key]
    if (!move) return
    event.preventDefault()
    const next = Math.min(total - 1, Math.max(0, move()))
    setActive(next)
    spines.current[next]?.focus()
  }

  const isOffered = (index: number) => offered && index === Math.floor(skillCount / 2)

  const spineProps = (volume: Volume, index: number) => {
    return {
      ref: (node: HTMLElement | null) => {
        spines.current[index] = node
      },
      className: 'volume',
      'data-kind': volume.kind,
      'data-out': open?.volume === volume ? '' : undefined,
      'data-offered': isOffered(index) ? '' : undefined,
      'aria-haspopup': ready ? ('dialog' as const) : undefined,
      // Before hydration every spine can be reached with Tab.
      tabIndex: ready && index !== active ? -1 : 0,
      style: volumeStyle(volume) as CSSProperties,
      onKeyDown: (event: KeyboardEvent) => onKeyDown(event, index),
      onFocus: () => setActive(index),
    }
  }

  let index = 0
  return (
    <div ref={root} className="case" data-ready={ready ? '' : undefined}>
      <div className="case-inside">
        <ul className="case-row" aria-label={texts.skillsLabel}>
          <Thing name="plant" width={202} height={194} rem={6.6} />
          {shelves.map((shelf) => (
            <li key={shelf.id} className="case-group">
              <ul className="case-volumes" aria-label={shelf.label}>
                {shelf.volumes.map((volume) => {
                  const i = index++
                  return (
                    <li key={volume.id}>
                      <a
                        {...spineProps(volume, i)}
                        href={`/${locale}${buildWorkHref({ skill: volume.id })}`}
                        onClick={(event: MouseEvent<HTMLAnchorElement>) => {
                          // New tab and the like keep working as a link.
                          if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
                          event.preventDefault()
                          take(volume, event.currentTarget)
                        }}
                      >
                        <bdi className="volume-title">{spineTitle(volume.title)}</bdi>
                        {isOffered(i) ? (
                          <span aria-hidden="true" className="volume-tag">
                            {texts.openMe}
                          </span>
                        ) : null}
                      </a>
                    </li>
                  )
                })}
              </ul>
              <span aria-hidden="true" className="case-label">
                {shelf.label}
              </span>
            </li>
          ))}
          <Thing name="globe" width={194} height={281} rem={9.4} />
        </ul>
        {books.length > 0 ? (
          <div className="case-reading">
          <ul className="case-row case-books" aria-label={texts.booksLabel}>
            {books.map((volume) => {
              const i = index++
              return (
                <li key={volume.id}>
                  <button
                    {...spineProps(volume, i)}
                    type="button"
                    data-favorite={volume.favorite ? '' : undefined}
                    onClick={(event) => take(volume, event.currentTarget)}
                  >
                    <span className="volume-title">{volume.title}</span>
                    <span className="sr-only"> — {volume.author}</span>
                  </button>
                </li>
              )
            })}
          </ul>
          <span aria-hidden="true" className="case-label">
            {texts.booksLabel}
          </span>
          </div>
        ) : null}
      </div>
      {open ? (
        <OpenBook
          volume={open.volume}
          from={open.from}
          projects={projects}
          locale={locale}
          texts={texts}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </div>
  )
}
