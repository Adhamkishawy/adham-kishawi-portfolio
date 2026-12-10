/**
 * T073 (SC-001): `pnpm check:parity`.
 *
 * Fails (exit 1) when any key in messages/en.json is missing or empty in
 * messages/ar.json, or the reverse, and prints the offending keys. The pure
 * comparison lives in src/lib/locale-parity.ts so the unit tests cover the
 * same code path (tests/unit/locale-parity.test.ts).
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { findLocaleParityProblems } from '../src/lib/locale-parity'

const messagesDir = join(import.meta.dirname, '..', 'messages')

function loadCatalog(locale: 'en' | 'ar'): Record<string, unknown> {
  const raw = readFileSync(join(messagesDir, `${locale}.json`), 'utf8')
  const parsed: unknown = JSON.parse(raw)
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    console.error(`messages/${locale}.json is not a JSON object`)
    process.exit(1)
  }
  return parsed as Record<string, unknown>
}

const en = loadCatalog('en')
const ar = loadCatalog('ar')
const problems = findLocaleParityProblems(en, ar)

if (problems.length > 0) {
  console.error(`locale parity: ${problems.length} problem(s) between en.json and ar.json`)
  for (const { key, side, problem } of problems) {
    console.error(`  messages/${side}.json  ${key}  → ${problem}`)
  }
  console.error('Every user-facing string must exist in both locales (Principle II).')
  process.exit(1)
}

console.log('locale parity: OK — every messages key exists and is non-empty in en and ar')
