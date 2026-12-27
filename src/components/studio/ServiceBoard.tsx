'use client'

import { X } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react'

import StepSketch from '@/components/portfolio/StepSketch'
import { Link } from '@/i18n/navigation'
import type { PublicProcessStep } from '@/lib/content/content-mappers'
import { noteOpening } from '@/lib/note-opening'

export type BoardOffer = {
  id: string
  title: string
  summary: string
  idealFor: string
  deliverables: string[]
  time?: string
  price?: string
}

export type BoardTexts = {
  open: string
  close: string
  includes: string
  idealFor: string
  time: string
  steps: string
  all: string
  talk: string
}

interface ServiceBoardProps {
  offers: BoardOffer[]
  steps: PublicProcessStep[]
  texts: BoardTexts
  /** The way to the Services page, hung on the board's lower edge. */
  /** The section's one action: straight to the contact page. */
  startLabel: string
  allLabel: string
}

/** A note's own small lean and pin colour, the same on every render. */
const LEAN = [-1.6, 1.1, -0.7, 1.8, -1.2, 0.8]

/**
 * The cork board of the studio (specs/012-room-objects US1): the offers as
 * pinned notes, and under them the way of working, a string from pin to pin.
 *
 * Every note is a link to the Services page. With JavaScript it comes off the
 * board instead and unfolds in a native modal dialog: Escape, the close
 * button or a click beside it pins it back and returns focus. The steps are
 * a real ordered list; the string is drawn by their own borders, so any
 * number of steps works.
 */
export default function ServiceBoard({ offers, steps, texts, startLabel, allLabel }: ServiceBoardProps) {
  const [taken, setTaken] = useState<{ offer: BoardOffer; from: DOMRect } | null>(null)
  const note = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (taken || !note.current) return
    note.current.focus({ preventScroll: true })
    note.current = null
  }, [taken])

  const take = (event: MouseEvent<HTMLAnchorElement>, offer: BoardOffer) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
    event.preventDefault()
    note.current = event.currentTarget
    setTaken({ offer, from: event.currentTarget.getBoundingClientRect() })
  }

  return (
    <div data-room-anchor="" className="cork">
      <div className="cork-inside">
        <ul className="cork-notes">
          {offers.map((offer, i) => (
            <li key={offer.id} style={{ '--lean': `${LEAN[i % LEAN.length]}deg` } as CSSProperties}>
              <Link
                href="/services"
                className="note"
                data-out={taken?.offer === offer ? '' : undefined}
                onClick={(event) => take(event, offer)}
              >
                <strong className="note-title">{offer.title}</strong>
                <span className="note-text">{noteOpening(offer.summary)}</span>
                <span className="note-foot">
                  {offer.time ? <bdi>{offer.time}</bdi> : null}
                  <span className="note-open">{texts.open}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {steps.length > 0 ? (
          <div data-home-process="">
            <h3 id="home-process-heading" className="cork-heading">
              {texts.steps}
            </h3>
            <ol data-ink="" aria-labelledby="home-process-heading" className="cork-steps">
              {steps.map((step, i) => (
                <li key={step.stepNumber} style={{ '--lean': `${-LEAN[i % LEAN.length] * 0.8}deg`, '--step': i } as CSSProperties}>
                  <StepSketch index={i} />
                  <p className="step-title">{step.title}</p>
                  <p className="step-text">{step.description}</p>
                </li>
              ))}
            </ol>
          </div>
        ) : null}
      </div>
      <p className="cork-all">
        <Link href="/contact" className="cork-start">
          {startLabel}
        </Link>
        <Link href="/services">{allLabel}</Link>
      </p>
      {taken ? <UnfoldedNote {...taken} texts={texts} onClose={() => setTaken(null)} /> : null}
    </div>
  )
}

function UnfoldedNote({
  offer,
  from,
  texts,
  onClose,
}: {
  offer: BoardOffer
  from: DOMRect
  texts: BoardTexts
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const node = dialog.current
    if (!node) return
    if (!node.open) node.showModal()
    document.documentElement.dataset.bookOpen = ''
    const running: Animation[] = []
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const sheet = node.querySelector<HTMLElement>('.sheet')!
      const to = sheet.getBoundingClientRect()
      const x = from.left + from.width / 2 - (to.left + to.width / 2)
      const y = from.top - to.top
      running.push(
        sheet.animate(
          [{ transform: `translate3d(${x}px, ${y}px, 0) scale(${from.width / to.width})` }, { transform: 'none' }],
          { duration: 620, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' },
        ),
      )
      // Folded in three: each part falls open from the edge of the one above.
      node.querySelectorAll<HTMLElement>('.sheet-fold').forEach((fold, i) => {
        running.push(
          fold.animate([{ transform: 'rotateX(-178deg)' }, { transform: 'rotateX(0deg)' }], {
            duration: 560,
            delay: 260 + i * 260,
            easing: 'cubic-bezier(0.3, 0, 0.15, 1)',
            fill: 'backwards',
          }),
        )
      })
    }
    return () => {
      for (const animation of running) animation.cancel()
      delete document.documentElement.dataset.bookOpen
    }
  }, [from])

  return (
    <dialog
      ref={dialog}
      className="open-book open-note"
      aria-labelledby="open-note-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close()
      }}
      data-lenis-prevent=""
    >
      <div className="sheet">
        <div className="sheet-part">
          <h2 id="open-note-title" className="bk-title">
            {offer.title}
          </h2>
          <p className="sheet-lead">{offer.summary}</p>
          {offer.idealFor ? (
            <p className="bk-lead">
              <strong>{texts.idealFor}:</strong> {offer.idealFor}
            </p>
          ) : null}
        </div>
        {/* Each fold holds the next one, so the sheet really unfolds. */}
        <div className="sheet-fold">
          {offer.deliverables.length > 0 ? (
            <div className="sheet-part">
              <h3>{texts.includes}</h3>
              <ul>
                {offer.deliverables.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className="sheet-fold">
            <div className="sheet-part sheet-end">
              {offer.time || offer.price ? (
                <p>
                  {offer.time ? (
                    <>
                      {texts.time}: <bdi>{offer.time}</bdi>
                    </>
                  ) : null}
                  {offer.price ? (
                    <strong data-service-price="">
                      <bdi>{offer.price}</bdi>
                    </strong>
                  ) : null}
                </p>
              ) : null}
              <p className="sheet-links">
                <Link href="/contact">{texts.talk}</Link>
                <Link href="/services">{texts.all}</Link>
              </p>
            </div>
          </div>
        </div>
        <button type="button" className="bk-close" onClick={() => dialog.current?.close()}>
          <X aria-hidden="true" className="size-5" />
          <span className="sr-only">{texts.close}</span>
        </button>
      </div>
    </dialog>
  )
}
