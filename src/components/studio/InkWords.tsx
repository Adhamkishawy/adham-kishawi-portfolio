import { Fragment, type CSSProperties } from 'react'

import { inkWords } from '@/lib/ink-words'

interface InkWordsProps {
  text: string
  /** The page's opening title: its ink starts with the first paint, no JavaScript needed. */
  opening?: boolean
}

/**
 * A main heading written in ink (specs/010-into-the-painting US3): every word
 * soaks into the paper once, and gets wet again under the pointer. By words
 * only, never by letters: Arabic letters are joined (src/lib/ink-words.ts).
 *
 * Accessibility contract: one unsplit accessible name in a visually hidden
 * span; the drawn copy is `aria-hidden`. The dry word is plain text and is
 * what everyone sees without JavaScript, under reduced motion, in print and
 * once the ink has settled. The filters are in InkFilters; InkPointer starts
 * the ink of the headings further down when they come into view.
 *
 * Only plain text belongs here: never wrap links or other controls.
 */
export default function InkWords({ text, opening = false }: InkWordsProps) {
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" data-ink={opening ? 'opening' : ''}>
        {inkWords(text).map((word, index) => (
          <Fragment key={index}>
            {index > 0 ? ' ' : null}
            <span className="ink-word" style={{ '--word-index': Math.min(index, 6) } as CSSProperties}>
              <span className="ink-dry">{word}</span>
              <span className="ink-wet">
                {/* Drawn by CSS, so the word is not in the page's text once more. */}
                <span data-word={word} />
              </span>
            </span>
          </Fragment>
        ))}
      </span>
    </>
  )
}
