import { formatLocaleCount } from '@/lib/locale-format'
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
    <ol className="grid list-none gap-x-12 gap-y-10 p-0 sm:gap-y-12 sm:grid-cols-2">
      {steps.map((step) => (
        <li key={step.stepNumber} className="print-avoid-break grid grid-cols-[3.25rem_minmax(0,1fr)] sm:block">
          <span
            aria-hidden="true"
            className="row-span-2 block font-[family-name:var(--font-display)] text-5xl leading-none font-semibold tabular-nums text-accent sm:text-6xl"
          >
            {formatLocaleCount(step.stepNumber, locale)}
          </span>
          <h3 className="mt-1 font-[family-name:var(--font-display)] text-2xl leading-snug font-semibold text-ink sm:mt-4">
            {step.title}
          </h3>
          <p className="mt-2 max-w-[44ch] text-pretty leading-relaxed text-muted">{step.description}</p>
        </li>
      ))}
    </ol>
  )
}
