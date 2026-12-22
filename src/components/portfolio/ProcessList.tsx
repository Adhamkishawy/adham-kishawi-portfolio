import type { PublicProcessStep } from '@/lib/content/content-mappers'

import BidiText from './BidiText'

type ProcessListProps = {
  steps: PublicProcessStep[]
}

/**
 * T047 (US2, FR-011): the numbered "how we'll work" flow — a real `<ol>` so
 * the order is semantic, with the step number in a badge (`<BidiText>` keeps
 * digits upright inside Arabic prose, FR-023). Zero client JS; each step
 * stays whole when printed (`.print-avoid-break`).
 */
export default function ProcessList({ steps }: ProcessListProps) {
  if (steps.length === 0) return null

  return (
    <ol className="flex list-none flex-col gap-4 p-0">
      {steps.map((step) => (
        <li
          key={step.stepNumber}
          className="studio-card flex flex-row items-start gap-4 p-5 print-avoid-break"
        >
          <span
            aria-hidden="true"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-accent/35 bg-bg font-[family-name:var(--font-display)] text-sm font-semibold tabular-nums text-accent"
          >
            <BidiText text={String(step.stepNumber)} />
          </span>
          <div>
            <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold text-ink">
              {step.title}
            </h3>
            <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-ink/90">
              {step.description}
            </p>
          </div>
        </li>
      ))}
    </ol>
  )
}
