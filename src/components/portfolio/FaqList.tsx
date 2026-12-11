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
    <div className="flex flex-col gap-3">
      {entries.map((entry) => (
        <details
          key={entry.id}
          className="rounded-lg border border-muted/30 bg-surface p-5 print-avoid-break"
        >
          <summary className="min-h-11 cursor-pointer font-medium underline-offset-4">
            {entry.question}
          </summary>
          <Paragraphs text={entry.answer} className="mt-3" />
        </details>
      ))}
    </div>
  )
}
