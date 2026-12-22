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
          className="studio-card group/faq overflow-hidden print-avoid-break"
        >
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 p-5 font-[family-name:var(--font-display)] text-[1.0625rem] font-semibold text-ink transition-colors hover:text-accent [&::-webkit-details-marker]:hidden">
            <span>{entry.question}</span>
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              width="16"
              height="16"
              className="size-4 shrink-0 text-muted transition-transform duration-200 group-open/faq:rotate-180 motion-reduce:transition-none"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M4 6l4 4 4-4" />
            </svg>
          </summary>
          <div className="border-t border-ink-line/12 px-5 pt-4 pb-5 text-[0.9375rem] leading-relaxed text-ink/90">
            <Paragraphs text={entry.answer} />
          </div>
        </details>
      ))}
    </div>
  )
}
