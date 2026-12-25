import type { PublicProcessStep } from '@/lib/content/content-mappers'
import { formatLocaleCount, type SiteLocale } from '@/lib/locale-format'

interface HomeProcessRowProps {
  steps: PublicProcessStep[]
  heading: string
  locale: SiteLocale
}

/**
 * "How we'll work" under the Home offers (board station): the dashboard's
 * `process-steps`. The order is the information, so this is the one numbered
 * list on the page — a real `<ol>`. Renders nothing while no step is
 * published.
 */
export default function HomeProcessRow({ steps, heading, locale }: HomeProcessRowProps) {
  if (steps.length === 0) return null

  return (
    <div data-home-process className="mt-16 sm:mt-20">
      <h3
        id="home-process-heading"
        data-reveal-lead
        className="font-[family-name:var(--font-display)] text-2xl font-semibold text-ink sm:text-3xl"
      >
        {heading}
      </h3>
      <ol
        aria-labelledby="home-process-heading"
        className="mt-7 grid list-none gap-x-10 gap-y-9 p-0 sm:grid-cols-2"
      >
        {steps.map((step) => (
          <li key={step.stepNumber} data-reveal-item className="flex gap-4">
            <span
              aria-hidden="true"
              className="w-8 shrink-0 font-[family-name:var(--font-display)] text-4xl leading-none font-semibold text-accent tabular-nums"
            >
              {formatLocaleCount(step.stepNumber, locale)}
            </span>
            <div>
              <p className="text-lg leading-snug font-semibold text-ink">{step.title}</p>
              <p className="mt-1.5 text-pretty text-[0.9375rem] leading-relaxed text-muted">
                {step.description}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
