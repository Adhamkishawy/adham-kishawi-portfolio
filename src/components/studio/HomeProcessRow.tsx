import type { PublicProcessStep } from '@/lib/content/content-mappers'
import { formatLocaleCount, type SiteLocale } from '@/lib/locale-format'

interface HomeProcessRowProps {
  steps: PublicProcessStep[]
  heading: string
  locale: SiteLocale
}

// Static class names (Tailwind only ships what it can read in the source).
const LG_COLUMNS: Record<number, string> = {
  1: 'lg:grid-cols-1',
  2: 'lg:grid-cols-2',
  3: 'lg:grid-cols-3',
  4: 'lg:grid-cols-4',
  5: 'lg:grid-cols-5',
}

/**
 * "How we'll work" under the Home service cards (board station): the
 * dashboard's `process-steps` as one calm numbered row, joined by a hairline
 * on wide screens. A real `<ol>`, so the order is semantic. Renders nothing
 * while no step is published.
 */
export default function HomeProcessRow({ steps, heading, locale }: HomeProcessRowProps) {
  if (steps.length === 0) return null
  const columns = LG_COLUMNS[Math.min(steps.length, 5)]

  return (
    <div data-home-process className="mt-10 border-t border-ink/10 pt-6 sm:mt-12">
      <h3
        id="home-process-heading"
        data-reveal-lead
        className="font-[family-name:var(--font-display)] text-lg font-semibold text-ink sm:text-xl"
      >
        {heading}
      </h3>
      <ol
        aria-labelledby="home-process-heading"
        className={`mt-5 grid list-none gap-x-6 gap-y-6 p-0 sm:grid-cols-2 ${columns}`}
      >
        {steps.map((step, index) => (
          <li key={step.stepNumber} data-reveal-item className="relative flex flex-col gap-2">
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl border border-accent/35 bg-bg font-[family-name:var(--font-display)] text-sm font-semibold text-accent tabular-nums"
              >
                {formatLocaleCount(step.stepNumber, locale)}
              </span>
              {index < steps.length - 1 ? (
                <span
                  aria-hidden="true"
                  className="hidden h-px flex-1 bg-ink-line/20 lg:block"
                />
              ) : null}
            </div>
            <p className="font-medium text-ink">{step.title}</p>
            <p className="text-pretty text-sm leading-relaxed text-muted">{step.description}</p>
          </li>
        ))}
      </ol>
    </div>
  )
}
