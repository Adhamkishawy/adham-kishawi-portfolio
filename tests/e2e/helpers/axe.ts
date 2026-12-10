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
 * Run axe and return the serious/critical violations in a compact, readable
 * form (the default AxeBuilder report is huge in a failure diff).
 */
export async function scanSeriousViolations(
  page: Page,
  options: { exclude?: string[] } = {},
): Promise<SeriousViolation[]> {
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
