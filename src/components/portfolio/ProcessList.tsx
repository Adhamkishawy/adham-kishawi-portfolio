import { formatLocaleCount, type SiteLocale } from '@/lib/locale-format'
import type { PublicProcessStep } from '@/lib/content/content-mappers'

import type { Locale } from '@/i18n/routing'

type ProcessListProps = {
  steps: PublicProcessStep[]
  locale: Locale
}

/**
 * T047 (US2, FR-011): the numbered "how we'll work" flow — a real `<ol>` so
 * the order is semantic, with the step number set large in the page's own
 * digits. Zero client JS; each step stays whole when printed.
 */
export default function ProcessList({ steps, locale }: ProcessListProps) {
  if (steps.length === 0) return null

  return (
    <ol className="grid list-none gap-x-12 gap-y-12 p-0 sm:grid-cols-2">
      {steps.map((step) => (
        <li key={step.stepNumber} className="print-avoid-break">
          <span
            aria-hidden="true"
            className="block font-[family-name:var(--font-display)] text-6xl leading-none font-semibold tabular-nums text-accent"
          >
            {formatLocaleCount(step.stepNumber, locale)}
          </span>
          <h3 className="mt-4 font-[family-name:var(--font-display)] text-2xl font-semibold text-ink">
            {step.title}
          </h3>
          <p className="mt-2 max-w-[44ch] text-pretty leading-relaxed text-muted">{step.description}</p>
        </li>
      ))}
    </ol>
  )
}
