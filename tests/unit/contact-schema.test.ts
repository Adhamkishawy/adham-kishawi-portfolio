import { describe, expect, it } from 'vitest'

import {
  CONTACT_LIMITS,
  clampPrefill,
  contactFieldErrors,
  contactFormSchema,
  isContactIntent,
} from '@/lib/contact/schema'

// 004 T012 (data-model.md §1 / contracts/contact-form.md §1): the shared Zod
// schema is the authority for fields and limits — these tests pin the exact
// matrix the e2e suites and the server action rely on.

const VALID = {
  name: 'Test Sender',
  email: 'Test@Example.com',
  company: 'Example Team',
  intent: 'hiring',
  message: 'A perfectly reasonable contact message.',
  locale: 'en',
} as const

describe('contactFormSchema', () => {
  it('accepts a valid submission and normalizes the email', () => {
    const parsed = contactFormSchema.parse(VALID)
    expect(parsed.email).toBe('test@example.com')
    expect(parsed.name).toBe('Test Sender')
  })

  it('keeps company optional and defaults it to an empty string', () => {
    const { company: _omitted, ...withoutCompany } = VALID
    expect(contactFormSchema.parse(withoutCompany).company).toBe('')
  })

  it('enforces every field limit (1–100 / email / 0–100 / 1–2000)', () => {
    expect(contactFormSchema.safeParse({ ...VALID, name: '' }).success).toBe(false)
    expect(
      contactFormSchema.safeParse({ ...VALID, name: 'a'.repeat(CONTACT_LIMITS.name) }).success,
    ).toBe(true)
    expect(
      contactFormSchema.safeParse({ ...VALID, name: 'a'.repeat(CONTACT_LIMITS.name + 1) }).success,
    ).toBe(false)

    expect(contactFormSchema.safeParse({ ...VALID, email: 'not-an-email' }).success).toBe(false)
    // Zod v4's email rule rejects single-character TLDs — 'a@b.co' is the minimal pass.
    expect(contactFormSchema.safeParse({ ...VALID, email: 'a@b.co' }).success).toBe(true)

    expect(
      contactFormSchema.safeParse({ ...VALID, company: 'c'.repeat(CONTACT_LIMITS.company) })
        .success,
    ).toBe(true)
    expect(
      contactFormSchema.safeParse({ ...VALID, company: 'c'.repeat(CONTACT_LIMITS.company + 1) })
        .success,
    ).toBe(false)

    expect(contactFormSchema.safeParse({ ...VALID, message: 'x' }).success).toBe(true)
    expect(
      contactFormSchema.safeParse({ ...VALID, message: 'm'.repeat(CONTACT_LIMITS.message) })
        .success,
    ).toBe(true)
    expect(
      contactFormSchema.safeParse({ ...VALID, message: 'm'.repeat(CONTACT_LIMITS.message + 1) })
        .success,
    ).toBe(false)
  })

  it('accepts only the three intents and the two locales', () => {
    for (const intent of ['hiring', 'freelance_project', 'other'] as const) {
      expect(contactFormSchema.safeParse({ ...VALID, intent }).success).toBe(true)
    }
    expect(contactFormSchema.safeParse({ ...VALID, intent: 'freelance project' }).success).toBe(
      false,
    )
    expect(contactFormSchema.safeParse({ ...VALID, locale: 'fr' }).success).toBe(false)
  })
})

describe('contactFieldErrors', () => {
  it('maps issues to their field keys without later issues overwriting earlier ones', () => {
    const result = contactFormSchema.safeParse({
      name: '',
      email: 'nope',
      intent: 'spam',
      message: '',
      locale: 'en',
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      const fieldErrors = contactFieldErrors(result.error)
      // locale 'en' is valid, so it contributes no issue.
      expect(Object.keys(fieldErrors).sort()).toEqual(['email', 'intent', 'message', 'name'])
    }
  })
})

describe('prefill helpers', () => {
  it('clamps prefill text to the given limit and trims whitespace', () => {
    expect(clampPrefill('  hello  ', 20)).toBe('hello')
    expect(clampPrefill('a'.repeat(50), 20)).toBe('a'.repeat(20))
    expect(clampPrefill(null, 20)).toBe('')
  })

  it('narrows intent values from URL parameters', () => {
    expect(isContactIntent('hiring')).toBe(true)
    expect(isContactIntent('freelance_project')).toBe(true)
    expect(isContactIntent('freelance project')).toBe(false)
    expect(isContactIntent(null)).toBe(false)
  })
})
