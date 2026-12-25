import { Plus } from 'lucide-react'

import type { PublicFaqEntry } from '@/lib/content/content-mappers'

import Paragraphs from './Paragraphs'

type FaqListProps = {
  entries: PublicFaqEntry[]
}

/**
 * T047 (US2, FR-013): question/answer pairs as native `<details>/<summary>`
 * disclosures — collapsible with zero client JS, and multi-paragraph answers
 * render through `Paragraphs` (blank lines split paragraphs, FR-021 clean
 * omission for blanks). The surrounding page owns the heading hierarchy
 * (e.g. one `<h2>` per topic on `/faq`).
 */
export default function FaqList({ entries }: FaqListProps) {
  if (entries.length === 0) return null

  return (
    <ul className="rule-list">
      {entries.map((entry) => (
        <li key={entry.id}>
          <details className="offer group print-avoid-break">
            <summary className="offer-summary">
              <span className="faq-question">{entry.question}</span>
              <Plus aria-hidden="true" className="offer-sign" />
            </summary>
            <div className="pb-7 leading-relaxed text-ink/90">
              <Paragraphs text={entry.answer} className="max-w-[62ch]" />
            </div>
          </details>
        </li>
      ))}
    </ul>
  )
}
