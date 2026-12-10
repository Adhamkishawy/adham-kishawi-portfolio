/**
 * T073 (SC-001): deep locale-parity check for `messages/en.json` ↔ `messages/ar.json`.
 *
 * Principle II (bilingual parity): no user-facing string may exist in only one
 * locale. This module holds the pure comparison so both the CLI script
 * (`scripts/check-locale-parity.ts`, run by `pnpm check:parity`) and the unit
 * tests (`tests/unit/locale-parity.test.ts`) share one implementation.
 *
 * Rules:
 * - Keys are compared deeply; a path is reported as a dot chain (`a.b.c`).
 * - A key that is present and non-empty on one side must be present and
 *   non-empty on the other. Empty/whitespace-only strings count as empty
 *   (they would render as nothing, i.e. a missing string).
 * - Keys missing on both sides are fine (they exist nowhere).
 * - A structural mismatch (object on one side, plain value on the other) is
 *   reported once as `type-mismatch`.
 */

export type ParitySide = 'en' | 'ar'

export type ParityProblemKind = 'missing' | 'empty' | 'type-mismatch'

export type LocaleParityProblem = {
  /** Dot chain to the offending key, e.g. `home.availability.limited`. */
  key: string
  /** The file that has the missing/empty/mismatched value. */
  side: ParitySide
  problem: ParityProblemKind
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

type LeafState = 'present' | 'empty' | 'missing' | 'object'

function leafState(value: unknown): LeafState {
  if (value === undefined) return 'missing'
  if (isPlainObject(value)) return 'object'
  if (typeof value === 'string') return value.trim().length > 0 ? 'present' : 'empty'
  return 'present' // numbers, booleans, arrays: non-empty by definition
}

function compare(
  en: unknown,
  ar: unknown,
  path: string,
  problems: LocaleParityProblem[],
): void {
  const enObj = isPlainObject(en)
  const arObj = isPlainObject(ar)

  // Both sides are branches: recurse over the union of their keys.
  if (enObj && arObj) {
    const keys = new Set([...Object.keys(en), ...Object.keys(ar)])
    for (const key of keys) {
      compare(en[key], ar[key], path ? `${path}.${key}` : key, problems)
    }
    return
  }

  // Structural mismatch (one branch, one leaf): report once at this path.
  if (enObj !== arObj) {
    problems.push({
      key: path,
      side: enObj ? 'ar' : 'en',
      problem: 'type-mismatch',
    })
    return
  }

  // Both leaves: a present value on one side requires the same on the other.
  const enState = leafState(en)
  const arState = leafState(ar)
  // An empty string is reported on its own side even when both sides are
  // empty: a key that renders nothing violates parity regardless.
  if (enState === 'empty') problems.push({ key: path, side: 'en', problem: 'empty' })
  if (arState === 'empty') problems.push({ key: path, side: 'ar', problem: 'empty' })
  if (enState === 'present' && arState === 'missing') {
    problems.push({ key: path, side: 'ar', problem: 'missing' })
  } else if (arState === 'present' && enState === 'missing') {
    problems.push({ key: path, side: 'en', problem: 'missing' })
  }
}

/** Returns every parity problem between the two parsed message catalogs. */
export function findLocaleParityProblems(
  en: unknown,
  ar: unknown,
): LocaleParityProblem[] {
  const problems: LocaleParityProblem[] = []
  compare(en, ar, '', problems)
  return problems.sort((a, b) => a.key.localeCompare(b.key) || a.side.localeCompare(b.side))
}
