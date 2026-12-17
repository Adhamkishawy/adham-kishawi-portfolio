'use client'

import { X } from 'lucide-react'
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react'

import {
  SPINE_PALETTE,
  authorInitials,
  spineSize,
  spineTitleSize,
} from '@/lib/bookshelf'
import type { PublicBook } from '@/lib/content/content-mappers'

export type BookshelfLabels = {
  /** Accessible name of the shelf list. */
  shelf: string
  /** Visible keyboard hint under the shelf. */
  hint: string
  /** The favourite mark in the detail card. */
  favorite: string
  /** Prefix of the year chip ("First published" → "First published 2008"). */
  published: string
  /** Close button of the detail card. */
  close: string
}

type BookshelfProps = {
  books: PublicBook[]
  labels: BookshelfLabels
  isRtl: boolean
}

type CardPosition = { top: number; inlineStart: number; caret: number; below: boolean }

/**
 * The About-page bookshelf: real books as typographic spines on wooden shelves.
 *
 * - Every spine is a real `<button>` (name: "title — author") in ONE roving
 *   tab stop: arrows move along the shelf (left/right follow the reading
 *   direction, so they flip in Arabic), up/down jump to the nearest spine on
 *   the row above/below, Home/End go to the ends.
 * - Enter/click takes the book out: a disclosure card anchored to the spine
 *   (non-modal, not a dialog) shows title, author, year and the favourite
 *   mark. Escape, the close button or a click elsewhere puts it back and
 *   returns focus to the spine. While a book is out, arrowing to another
 *   spine opens that one instead, so the shelf can be browsed by keyboard.
 * - Without JS the spines still render (server HTML); only the card needs JS.
 * - Motion is CSS only (globals.css `.bookcase*`), and reduced motion turns
 *   the slide/tilt and the card fade into instant state changes.
 */
export default function Bookshelf({ books, labels, isRtl }: BookshelfProps) {
  const cardId = useId()
  const caseRef = useRef<HTMLDivElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const spineRefs = useRef<Array<HTMLButtonElement | null>>([])
  const [active, setActive] = useState(0)
  const [open, setOpen] = useState<number | null>(null)
  const [position, setPosition] = useState<CardPosition | null>(null)

  const openBook = open === null ? null : (books[open] ?? null)

  const focusSpine = useCallback((index: number) => {
    spineRefs.current[index]?.focus({ preventScroll: false })
  }, [])

  const close = useCallback(
    (restoreFocus: boolean) => {
      const index = open
      setOpen(null)
      setPosition(null)
      if (restoreFocus && index !== null) spineRefs.current[index]?.focus({ preventScroll: true })
    },
    [open],
  )

  // Anchor the card to the open spine: above it when there is room inside the
  // bookcase, otherwise below its row; centred on the spine, clamped to the case.
  useLayoutEffect(() => {
    if (open === null) return
    const place = () => {
      const bookcase = caseRef.current
      const card = cardRef.current
      const spine = spineRefs.current[open]
      if (!bookcase || !card || !spine) return
      const caseRect = bookcase.getBoundingClientRect()
      const spineRect = spine.getBoundingClientRect()
      const slotRect = (spine.parentElement ?? spine).getBoundingClientRect()
      const cardWidth = card.offsetWidth
      const cardHeight = card.offsetHeight
      const pad = 8
      const gap = 12
      // The slot, not the (tilted) spine: its box never moves while the book is out.
      const spineCentre = slotRect.left + slotRect.width / 2 - caseRect.left
      const left = Math.min(
        Math.max(pad, spineCentre - cardWidth / 2),
        Math.max(pad, caseRect.width - cardWidth - pad),
      )
      const aboveTop = spineRect.top - caseRect.top - cardHeight - gap
      const below = aboveTop < 0
      const top = below ? slotRect.bottom - caseRect.top + gap : aboveTop
      const caretFromLeft = Math.min(Math.max(16, spineCentre - left), cardWidth - 16)
      setPosition({
        top,
        below,
        inlineStart: isRtl ? caseRect.width - left - cardWidth : left,
        caret: isRtl ? cardWidth - caretFromLeft : caretFromLeft,
      })
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [open, isRtl])

  // Hydration marker: the keyboard browsing and the card are live from here on.
  useEffect(() => {
    caseRef.current?.setAttribute('data-ready', '')
  }, [])

  // A click anywhere outside the card and the spines puts the book back.
  useEffect(() => {
    if (open === null) return
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null
      if (!target) return
      if (cardRef.current?.contains(target)) return
      if (spineRefs.current.some((spine) => spine?.contains(target))) return
      const focusWasInCard = cardRef.current?.contains(document.activeElement) ?? false
      close(false)
      // Return focus to the spine unless the click itself moved focus somewhere real.
      requestAnimationFrame(() => {
        const current = document.activeElement
        if (focusWasInCard || current === null || current === document.body) {
          spineRefs.current[open]?.focus({ preventScroll: true })
        }
      })
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open, close])

  const moveTo = (index: number) => {
    const next = Math.min(Math.max(index, 0), books.length - 1)
    setActive(next)
    focusSpine(next)
    if (open !== null && next !== open) {
      setPosition(null)
      setOpen(next)
    }
  }

  /** Nearest spine (by horizontal centre) on the next row up (-1) or down (+1). */
  const rowNeighbour = (from: number, direction: 1 | -1): number => {
    const rects = spineRefs.current.map((spine) => spine?.parentElement?.getBoundingClientRect())
    const current = rects[from]
    if (!current) return from
    const centre = current.left + current.width / 2
    let rowTop: number | null = null
    for (const rect of rects) {
      if (!rect) continue
      const isOtherRow = direction === 1 ? rect.top > current.top + 4 : rect.top < current.top - 4
      if (!isOtherRow) continue
      if (rowTop === null || (direction === 1 ? rect.top < rowTop : rect.top > rowTop)) {
        rowTop = rect.top
      }
    }
    if (rowTop === null) return from
    let best = from
    let bestDistance = Infinity
    rects.forEach((rect, index) => {
      if (!rect || Math.abs(rect.top - rowTop!) > 4) return
      const distance = Math.abs(rect.left + rect.width / 2 - centre)
      if (distance < bestDistance) {
        bestDistance = distance
        best = index
      }
    })
    return best
  }

  const onSpineKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const forward = isRtl ? 'ArrowLeft' : 'ArrowRight'
    const backward = isRtl ? 'ArrowRight' : 'ArrowLeft'
    let next: number | null = null
    if (event.key === forward) next = index + 1
    else if (event.key === backward) next = index - 1
    else if (event.key === 'ArrowDown') next = rowNeighbour(index, 1)
    else if (event.key === 'ArrowUp') next = rowNeighbour(index, -1)
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = books.length - 1
    if (next === null) return
    event.preventDefault()
    moveTo(next)
  }

  const onCaseKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape' && open !== null) {
      event.preventDefault()
      event.stopPropagation()
      close(true)
    }
  }

  const toggle = (index: number) => {
    setActive(index)
    setPosition(null)
    setOpen((current) => (current === index ? null : index))
  }

  const cardStyle: CSSProperties | undefined = position
    ? ({
        top: `${position.top}px`,
        insetInlineStart: `${position.inlineStart}px`,
        '--card-caret': `${position.caret}px`,
        '--card-cloth': openBook ? SPINE_PALETTE[openBook.spineColor].cloth : undefined,
      } as CSSProperties)
    : undefined

  return (
    <div className="bookcase-wrap">
      <div ref={caseRef} className="bookcase" onKeyDown={onCaseKeyDown}>
        <ul className="bookcase-shelves" aria-label={labels.shelf}>
          {books.map((book, index) => {
            const size = spineSize(book.id, book.title.length)
            const tone = SPINE_PALETTE[book.spineColor]
            const style = {
              '--spine-h': `${size.height}rem`,
              '--spine-w': `${size.width}rem`,
              '--spine-title': `${spineTitleSize(book.title.length)}rem`,
              '--cloth': tone.cloth,
              '--spine-ink': tone.ink,
            } as CSSProperties
            const isOpen = open === index
            return (
              <li key={book.id} className="bookcase-slot">
                <button
                  ref={(element) => {
                    spineRefs.current[index] = element
                  }}
                  type="button"
                  className="book-spine"
                  data-favorite={book.favorite ? '' : undefined}
                  data-open={isOpen ? '' : undefined}
                  style={style}
                  tabIndex={index === active ? 0 : -1}
                  aria-expanded={isOpen}
                  aria-controls={cardId}
                  onClick={() => toggle(index)}
                  onKeyDown={(event) => onSpineKeyDown(event, index)}
                  onFocus={() => setActive(index)}
                >
                  <span className="book-spine-title">{book.title}</span>
                  <span className="sr-only"> — {book.author}</span>
                  <span aria-hidden="true" className="book-spine-mark">
                    {authorInitials(book.author)}
                  </span>
                </button>
              </li>
            )
          })}
          <li aria-hidden="true" className="bookcase-slot bookcase-bookend-slot">
            <span className="bookcase-bookend" />
          </li>
        </ul>

        <div
          ref={cardRef}
          id={cardId}
          role="group"
          aria-label={openBook ? `${openBook.title} — ${openBook.author}` : undefined}
          className="book-card"
          data-placed={position ? '' : undefined}
          data-below={position?.below ? '' : undefined}
          style={cardStyle}
          hidden={openBook === null}
        >
          {openBook ? (
            <>
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-[family-name:var(--font-display)] text-lg leading-snug font-semibold text-ink">
                  {openBook.title}
                </h3>
                <button
                  type="button"
                  className="book-card-close"
                  aria-label={labels.close}
                  onClick={() => close(true)}
                >
                  <X aria-hidden="true" className="size-4" />
                </button>
              </div>
              <p className="mt-1 text-sm text-muted">{openBook.author}</p>
              {openBook.year !== undefined || openBook.favorite ? (
                <ul className="mt-3 flex list-none flex-wrap items-center gap-2 p-0 text-xs">
                  {openBook.year !== undefined ? (
                    <li className="book-card-chip">
                      {labels.published} {openBook.year}
                    </li>
                  ) : null}
                  {openBook.favorite ? (
                    <li className="book-card-chip book-card-favorite">
                      <span aria-hidden="true" className="book-card-gilt" />
                      {labels.favorite}
                    </li>
                  ) : null}
                </ul>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
      <p className="mt-3 text-xs text-muted">{labels.hint}</p>
    </div>
  )
}
