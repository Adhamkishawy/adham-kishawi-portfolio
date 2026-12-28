import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'

export type SeriousViolation = {
  id: string
  impact: string
  help: string
  targets: string[]
}

/** Only these impacts fail the suite (SC-005: 0 serious or critical). */
const FAILING_IMPACTS = new Set(['serious', 'critical'])

/**
 * The scan targets the steady state. The Home hero plays a short (≤ 1.6 s)
 * CSS entrance on every visit, and a mid-fade CTA would be measured at
 * partial opacity by color-contrast, so wait for every FINITE animation to
 * finish first (ambient loops are infinite and never block; what follows the
 * scroll, like the wall titles, ends only when the page is scrolled past it).
 */
export async function settleEntranceAnimations(page: Page): Promise<void> {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter(
          (animation) =>
            animation.timeline === document.timeline && animation.effect?.getComputedTiming().endTime !== Infinity,
        )
        .map((animation) => animation.finished.catch(() => undefined)),
    ),
  )
}

/**
 * Run axe and return the serious/critical violations in a compact, readable
 * form (the default AxeBuilder report is huge in a failure diff).
 */
export async function scanSeriousViolations(
  page: Page,
  options: { exclude?: string[] } = {},
): Promise<SeriousViolation[]> {
  await settleEntranceAnimations(page)
  let builder = new AxeBuilder({ page })
  for (const selector of options.exclude ?? []) {
    builder = builder.exclude(selector)
  }

  const results: Awaited<ReturnType<AxeBuilder['analyze']>> = await builder.analyze()
  return results.violations
    .filter((violation) => violation.impact != null && FAILING_IMPACTS.has(violation.impact))
    .map((violation) => ({
      id: violation.id,
      impact: violation.impact ?? 'unknown',
      help: violation.help,
      targets: violation.nodes.map((node) => node.target.join(' ')),
    }))
}

/** Format for `expect(...).toEqual([])` failure messages. */
export function formatViolations(violations: SeriousViolation[]): string[] {
  return violations.map(
    (v) => `${v.id} (${v.impact}): ${v.help} — on ${v.targets.join(', ')}`,
  )
}
