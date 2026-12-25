import { Fragment, type CSSProperties } from 'react'

interface InkWordsProps {
  text: string
}

/**
 * Large type written in ink: every word soaks into the paper once, and gets
 * wet again under the pointer (specs/010-into-the-painting US3). By words
 * only, never by letters: Arabic letters are joined.
 *
 * Accessibility contract (as SplitWords): one unsplit accessible name in a
 * visually hidden span; the drawn copy is `aria-hidden`. The dry word is
 * plain text and is what everyone sees without JavaScript, under reduced
 * motion and once the ink has settled. The filters are in InkFilters; the
 * pointer is followed by InkPointer.
 */
export default function InkWords({ text }: InkWordsProps) {
  const words = text.trim().split(/\s+/).filter(Boolean)
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" data-ink="">
        {words.map((word, index) => (
          <Fragment key={index}>
            {index > 0 ? ' ' : null}
            <span className="ink-word" style={{ '--word-index': index } as CSSProperties}>
              <span className="ink-dry">{word}</span>
              <span className="ink-wet">
                <span>{word}</span>
              </span>
            </span>
          </Fragment>
        ))}
      </span>
    </>
  )
}
