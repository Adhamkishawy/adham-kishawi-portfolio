import { Fragment, type CSSProperties } from 'react'

interface SplitWordsProps {
  text: string
}

/**
 * Word-by-word reveal markup for a heading (Home choreography, 005 studio day).
 *
 * Accessibility contract: the heading keeps ONE unsplit accessible name — the
 * full string lives in a visually hidden span, and the per-word copy is
 * `aria-hidden`, so screen readers never hear "Web. developer. building."
 * Every word sits in its own clip mask (`.split-word-mask`) so it can rise
 * from behind a line. Words are fully visible by default: with JS off, under
 * reduced motion, and before any animation runs, the heading reads normally.
 *
 * Who animates it:
 * - the hero H1 — CSS keyframes from first paint (`.studio-hero-title`);
 * - section headings — the GSAP runtime in StudioMotionLoader, on scroll entry.
 *
 * Only plain text belongs here: never wrap links or other interactive content.
 */
export default function SplitWords({ text }: SplitWordsProps) {
  const words = text.trim().split(/\s+/).filter(Boolean)
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" data-split-words="">
        {words.map((word, index) => (
          <Fragment key={index}>
            {index > 0 ? ' ' : null}
            <span className="split-word-mask">
              <span
                className="split-word"
                style={{ '--word-index': index } as CSSProperties}
              >
                {word}
              </span>
            </span>
          </Fragment>
        ))}
      </span>
    </>
  )
}
