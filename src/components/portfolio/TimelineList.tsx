import type { PublicTimelineEntry } from '@/lib/content/content-mappers'

import BidiText from './BidiText'

type TimelineListProps = {
  entries: PublicTimelineEntry[]
}

/**
 * T047 (US2, FR-010/FR-012): the compact timeline shared by the About page and
 * the print-friendly Resume. Each entry stays whole across page breaks
 * (`.print-avoid-break`), the timeframe rides in a `<BidiText>` so ranges like
 * "2024 – Present" never scramble inside Arabic prose (FR-023), and the
 * optional location + highlights hide cleanly when blank (FR-021).
 */
export default function TimelineList({ entries }: TimelineListProps) {
  if (entries.length === 0) return null

  return (
    <ol className="relative flex list-none flex-col gap-6 border-s-2 border-ink-line/20 p-0 ps-6 print:border-ink/25">
      {entries.map((entry) => (
        <li key={entry.id} className="relative print-avoid-break">
          <span
            aria-hidden="true"
            className="absolute -start-[1.875rem] top-1.5 size-2.5 rounded-full bg-accent ring-4 ring-bg print:ring-0"
          />
          <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-[family-name:var(--font-display)] text-lg font-semibold text-ink">
              {entry.organization}
            </span>
            <span className="inline-flex items-center rounded-full border border-ink-line/15 bg-bg px-2.5 py-0.5 text-xs font-medium tabular-nums text-muted">
              <BidiText text={entry.timeframe} />
            </span>
          </p>
          <p className="mt-1 text-[0.9375rem] font-medium text-ink/90">{entry.title}</p>
          {entry.location ? <p className="mt-0.5 text-sm text-muted">{entry.location}</p> : null}
          {entry.highlights.length > 0 ? (
            <ul className="mt-2.5 list-disc space-y-1.5 ps-5 text-sm leading-relaxed text-ink/90">
              {entry.highlights.map((highlight, index) => (
                <li key={index}>{highlight}</li>
              ))}
            </ul>
          ) : null}
        </li>
      ))}
    </ol>
  )
}
