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
    <ol className="flex list-none flex-col gap-6 p-0">
      {entries.map((entry) => (
        <li key={entry.id} className="print-avoid-break">
          <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-medium">{entry.organization}</span>
            <span className="text-sm text-muted">
              <BidiText text={entry.timeframe} />
            </span>
          </p>
          <p className="mt-1">{entry.title}</p>
          {entry.location ? <p className="mt-1 text-sm text-muted">{entry.location}</p> : null}
          {entry.highlights.length > 0 ? (
            <ul className="mt-2 list-disc space-y-1 ps-5">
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
