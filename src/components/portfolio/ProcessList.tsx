import type { CSSProperties } from 'react'

import { formatLocaleCount } from '@/lib/locale-format'
import type { PublicProcessStep } from '@/lib/content/content-mappers'

import StepSketch from './StepSketch'

import type { Locale } from '@/i18n/routing'

type ProcessListProps = {
  steps: PublicProcessStep[]
  locale: Locale
}

/** Each note's own small lean. */
const LEAN = [1.1, -0.8, 0.6, -1.3]

/**
 * T047 (US2, FR-011): the numbered "how we'll work" flow — a real `<ol>` so
 * the order is semantic, as notes on the cork board with a string from pin to
 * pin (globals.css → `.cork`), numbered in the page's own digits. Zero client
 * JS; each step stays whole when printed.
 */
export default function ProcessList({ steps, locale }: ProcessListProps) {
  if (steps.length === 0) return null

  return (
    <ol data-ink="" className="cork-steps">
      {steps.map((step, i) => (
        <li
          key={step.stepNumber}
          className="print-avoid-break"
          style={{ '--lean': `${LEAN[i % LEAN.length]}deg`, '--step': i } as CSSProperties}
        >
          <StepSketch index={i} />
          <div>
            <span aria-hidden="true" className="step-number">
              {formatLocaleCount(step.stepNumber, locale)}
            </span>
            <h3 className="step-title">{step.title}</h3>
          </div>
          <p className="step-text">{step.description}</p>
        </li>
      ))}
    </ol>
  )
}
