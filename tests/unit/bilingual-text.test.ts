import type { TextFieldSingleValidation } from 'payload'

import { describe, expect, it } from 'vitest'

import { bilingualText } from '@/fields/bilingualText'

/**
 * T004 (FR-018, data-model.md §1.2): publish-gated bilingual validation.
 *
 * The `bilingualText()` factory is treated as the public API: the en/ar `validate`
 * callbacks are pulled out of the generated field tree and called exactly like
 * Payload calls them — `(value, { data, siblingData, req })`.
 */

/** The validation context Payload passes as the second argument of `validate`. */
type ValidationArgs = Parameters<TextFieldSingleValidation>[1]

type BilingualRequired = NonNullable<Parameters<typeof bilingualText>[0]['required']>

function validatorsOf(required: BilingualRequired): {
  en: TextFieldSingleValidation
  ar: TextFieldSingleValidation
} {
  const field = bilingualText({
    name: 'title',
    label: { en: 'Title', ar: 'العنوان' },
    maxLength: 10,
    required,
  }) as { fields?: Array<{ fields?: Array<{ validate?: unknown }> }> }
  const fields = (field.fields?.[0]?.fields ?? []) as Array<{ validate?: unknown }>
  return {
    en: fields[0]?.validate as TextFieldSingleValidation,
    ar: fields[1]?.validate as TextFieldSingleValidation,
  }
}

/** A fake Payload context: document data, sibling-field data, dashboard language. */
const args = (
  data?: Record<string, unknown>,
  sibling?: Record<string, unknown>,
  language?: string,
): ValidationArgs =>
  ({
    data,
    siblingData: sibling,
    req: language ? { i18n: { language } } : undefined,
  }) as ValidationArgs

const run = (
  validate: TextFieldSingleValidation,
  value: unknown,
  a?: ValidationArgs,
): true | string => validate(value as string | null | undefined, a ?? args()) as true | string

describe("required: 'both' — unchanged Feature 001 behavior", () => {
  const { en, ar } = validatorsOf('both')

  it('accepts a fully filled pair', () => {
    expect(run(en, 'Hello', args({ status: 'published' }, { ar: 'أهلا' }))).toBe(true)
    expect(run(ar, 'أهلا', args({ status: 'published' }, { en: 'Hello' }))).toBe(true)
  })

  it('rejects a missing language even when the document is a draft', () => {
    expect(run(ar, '', args({ status: 'draft' }, { en: 'Hello' }))).not.toBe(true)
    expect(run(en, '', args({ status: 'draft' }, { ar: 'أهلا' }))).not.toBe(true)
  })

  it('rejects an empty pair and enforces maxLength', () => {
    expect(run(en, '', args())).not.toBe(true)
    expect(run(en, 'x'.repeat(11), args(undefined, { ar: 'x' }))).not.toBe(true)
  })
})

describe("required: 'bothIfAny' — unchanged Feature 001 behavior", () => {
  const { en, ar } = validatorsOf('bothIfAny')

  it('accepts a fully empty pair', () => {
    expect(run(en, '', args())).toBe(true)
    expect(run(ar, '', args())).toBe(true)
  })

  it('demands the sibling once one side is filled, and only that side errors', () => {
    expect(run(ar, '', args(undefined, { en: 'Hello' }))).not.toBe(true)
    expect(run(en, 'Hello', args(undefined, { ar: '' }))).toBe(true)
  })

  it('treats whitespace-only as empty', () => {
    expect(run(ar, '   ', args(undefined, { en: 'Hello' }))).not.toBe(true)
  })
})

describe("required: 'bothOnPublish' (FR-018)", () => {
  const { en, ar } = validatorsOf('bothOnPublish')

  it('lets a draft stay empty or single-language', () => {
    expect(run(en, '', args({ status: 'draft' }))).toBe(true)
    expect(run(ar, '', args({ status: 'draft' }, { en: 'Hello' }))).toBe(true)
    expect(run(en, 'Hello', args({ status: 'draft' }, { ar: '' }))).toBe(true)
  })

  it('treats a document without status as not published', () => {
    expect(run(en, '', args())).toBe(true)
    expect(run(ar, '', args(undefined, { en: 'Hello' }))).toBe(true)
  })

  it('blocks publishing when either language is empty', () => {
    expect(run(ar, '', args({ status: 'published' }, { en: 'Hello' }))).not.toBe(true)
    expect(run(en, '', args({ status: 'published' }, { ar: 'أهلا' }))).not.toBe(true)
    expect(run(en, '', args({ status: 'published' }))).not.toBe(true)
    expect(run(ar, '   ', args({ status: 'published' }, { en: 'Hello' }))).not.toBe(true)
  })

  it('accepts a complete published pair', () => {
    expect(run(en, 'Hello', args({ status: 'published' }, { ar: 'أهلا' }))).toBe(true)
    expect(run(ar, 'أهلا', args({ status: 'published' }, { en: 'Hello' }))).toBe(true)
  })

  it('still enforces maxLength on filled drafts', () => {
    expect(run(en, 'x'.repeat(11), args({ status: 'draft' }))).not.toBe(true)
  })

  it('names the missing language in the dashboard language', () => {
    expect(run(ar, '', args({ status: 'published' }, { en: 'Hello' }))).toContain('Arabic')
    expect(run(ar, '', args({ status: 'published' }, { en: 'Hello' }, 'ar'))).toContain('العربي')
    expect(run(en, '', args({ status: 'published' }, { ar: 'أهلا' }))).toContain('English')
    expect(run(en, '', args({ status: 'published' }, { ar: 'أهلا' }, 'ar'))).toContain('الإنجليزي')
  })
})

describe("required: 'bothIfAnyOnPublish' (FR-018)", () => {
  const { en, ar } = validatorsOf('bothIfAnyOnPublish')

  it('lets a draft hold partial text', () => {
    expect(run(en, 'Hello', args({ status: 'draft' }, { ar: '' }))).toBe(true)
    expect(run(ar, '', args({ status: 'draft' }, { en: 'Hello' }))).toBe(true)
  })

  it('accepts publishing an entirely empty pair (the field is optional overall)', () => {
    expect(run(en, '', args({ status: 'published' }))).toBe(true)
    expect(run(ar, '', args({ status: 'published' }))).toBe(true)
  })

  it('flags the empty side of a half-filled published pair', () => {
    expect(run(ar, '', args({ status: 'published' }, { en: 'Hello' }))).not.toBe(true)
    expect(run(ar, '', args({ status: 'published' }, { en: 'Hello' }))).toContain('Arabic')
    expect(run(en, 'Hello', args({ status: 'published' }, { ar: '' }))).toBe(true)
  })

  it('accepts a complete published pair', () => {
    expect(run(en, 'Hello', args({ status: 'published' }, { ar: 'أهلا' }))).toBe(true)
    expect(run(ar, 'أهلا', args({ status: 'published' }, { en: 'Hello' }))).toBe(true)
  })
})
