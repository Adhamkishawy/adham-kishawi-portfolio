import type { PublicTimelineEntry } from '@/lib/content/content-mappers'

import BidiText from './BidiText'

type TimelineListProps = {
  entries: PublicTimelineEntry[]
  /** Each role in a wooden frame, as on the studio wall (About); the resume stays plain. */
  framed?: boolean
}

/**
 * T047 (US2, FR-010/FR-012): the compact timeline shared by the About page and
 * the print-friendly Resume. Each entry stays whole across page breaks
 * (`.print-avoid-break`), the timeframe rides in a `<BidiText>` so ranges like
 * "2024 – Present" never scramble inside Arabic prose (FR-023), and the
 * optional location + highlights hide cleanly when blank (FR-021).
 */
export default function TimelineList({ entries, framed = false }: TimelineListProps) {
  if (entries.length === 0) return null

  return (
    <ol className={framed ? 'gallery-roles' : 'rule-list'}>
      {entries.map((entry) => (
        <li
          key={entry.id}
          className={
            framed
              ? 'framed print-avoid-break'
              : 'py-7 first:border-t-0 first:pt-0 last:border-b-0 last:pb-0 print-avoid-break'
          }
        >
          <div className={framed ? 'framed-mat' : undefined}>
          <p className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <span className="font-[family-name:var(--font-display)] text-2xl font-semibold">
              {entry.title}
            </span>
            <span className="text-[0.9375rem] tabular-nums opacity-80">
              <BidiText text={entry.timeframe} />
            </span>
          </p>
          <p className={`mt-1 text-lg font-medium ${framed ? 'framed-place' : 'text-accent'}`}>{entry.organization}</p>
          {entry.location ? <p className="mt-0.5 text-sm opacity-80">{entry.location}</p> : null}
          {entry.highlights.length > 0 ? (
            <ul className="mt-4 max-w-[64ch] list-disc space-y-2 ps-5 text-base leading-relaxed">
              {entry.highlights.map((highlight, index) => (
                <li key={index}>{highlight}</li>
              ))}
            </ul>
          ) : null}
          </div>
        </li>
      ))}
    </ol>
  )
}
