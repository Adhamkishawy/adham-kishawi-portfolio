import type { FieldHook, TextFieldSingleValidation } from 'payload'

import { describe, expect, it } from 'vitest'

import {
  lowercaseTrim,
  trimToEmpty,
  validateEmail,
  validatePhone,
  validateSocialUrl,
} from '@/fields/validators'

/** The validation context Payload passes as the second argument of `validate`. */
type ValidationArgs = Parameters<TextFieldSingleValidation>[1]

/** A fake context with the dashboard running in Arabic, like the admin UI sends. */
const arabicArgs = {
  req: { i18n: { language: 'ar' } },
} as unknown as ValidationArgs

const run = (
  validate: TextFieldSingleValidation,
  value: string | null | undefined,
  args?: ValidationArgs,
): true | string => validate(value, args as ValidationArgs) as true | string

/** Field hooks are called with one args object; only `value` matters for these two. */
const call = (hook: FieldHook, value: unknown): unknown => hook({ value } as never)

describe('validateEmail (FR-012)', () => {
  it('accepts valid addresses', () => {
    expect(run(validateEmail, 'adhamkishawi@gmail.com')).toBe(true)
    expect(run(validateEmail, 'a.b+tag@sub.example.co')).toBe(true)
  })

  it('rejects a dotless domain, spaces, several @s and a missing @', () => {
    for (const bad of [
      'adham.gmail.com',
      'a b@example.com',
      'a@@example.com',
      'user@localhost',
      'user@examplecom',
    ]) {
      expect(run(validateEmail, bad)).not.toBe(true)
    }
  })

  it('is required: empty values are rejected with a message', () => {
    expect(run(validateEmail, '')).not.toBe(true)
    expect(run(validateEmail, '   ')).not.toBe(true)
    expect(run(validateEmail, null)).not.toBe(true)
    expect(run(validateEmail, undefined)).not.toBe(true)
  })

  it('explains the fix in English and Egyptian Arabic', () => {
    expect(run(validateEmail, 'not-an-email')).toContain('name@example.com')
    expect(run(validateEmail, 'not-an-email', arabicArgs)).toContain('إيميل')
  })
})

describe('validatePhone (FR-012, E.164)', () => {
  it('accepts E.164 numbers', () => {
    expect(run(validatePhone, '+201031445949')).toBe(true)
    expect(run(validatePhone, '+12025550123')).toBe(true)
    expect(run(validatePhone, '+441632960961')).toBe(true)
  })

  it('rejects local format, spaces, a leading 0 after +, and too-short or too-long numbers', () => {
    for (const bad of [
      '01031445949',
      '201031445949',
      '+20 103 144 5949',
      '+01031445949',
      '+2010',
      '+201031445949000000',
    ]) {
      expect(run(validatePhone, bad)).not.toBe(true)
    }
  })

  it('is required and shows the +201031445949 example in both languages', () => {
    expect(run(validatePhone, '')).not.toBe(true)
    expect(run(validatePhone, '01031445949')).toContain('+201031445949')
    expect(run(validatePhone, '01031445949', arabicArgs)).toContain('الصيغة الدولية')
    expect(run(validatePhone, '01031445949', arabicArgs)).toContain('+201031445949')
  })
})

describe("validateSocialUrl('github')", () => {
  const validate = validateSocialUrl('github')

  it('accepts a profile link (letters/digits/hyphens user, trailing slash tolerated)', () => {
    expect(run(validate, 'https://github.com/Adhamkishawy')).toBe(true)
    expect(run(validate, 'https://github.com/adham-kishawi')).toBe(true)
    expect(run(validate, 'https://github.com/adham-kishawi/')).toBe(true)
  })

  it('rejects the wrong scheme or host, no path, extra path segments and no scheme', () => {
    for (const bad of [
      'http://gitlab.com/x',
      'https://gitlab.com/x',
      'https://github.com',
      'https://github.com/',
      'https://github.com/adhamkishawy/repositories',
      'github.com/adhamkishawy',
      'https://www.github.com/adhamkishawy',
    ]) {
      expect(run(validate, bad)).not.toBe(true)
    }
  })

  it('treats empty as valid (optional link, FR-014) and names the expected form', () => {
    for (const empty of ['', '   ', null, undefined]) {
      expect(run(validate, empty)).toBe(true)
    }
    expect(run(validate, 'http://gitlab.com/x')).toContain('https://github.com/username')
    expect(run(validate, 'http://gitlab.com/x', arabicArgs)).toContain('GitHub')
  })
})

describe("validateSocialUrl('linkedin')", () => {
  const validate = validateSocialUrl('linkedin')

  it('accepts https links with or without www and a profile path', () => {
    expect(run(validate, 'https://linkedin.com/in/adhamkishawi')).toBe(true)
    expect(run(validate, 'https://www.linkedin.com/in/adham-kishawi/')).toBe(true)
  })

  it('rejects a bare domain, http, another host and an off-site lookalike', () => {
    for (const bad of [
      'https://linkedin.com',
      'http://www.linkedin.com/in/x',
      'https://linkedin.co.uk/in/x',
      'https://evil.com/linkedin.com/in/x',
    ]) {
      expect(run(validate, bad)).not.toBe(true)
    }
  })

  it('treats empty as valid and names the expected form', () => {
    expect(run(validate, '   ')).toBe(true)
    expect(run(validate, 'nope')).toContain('linkedin.com/in/username')
  })
})

describe("validateSocialUrl('facebook')", () => {
  const validate = validateSocialUrl('facebook')

  it('accepts https links with or without www and a profile path', () => {
    expect(run(validate, 'https://facebook.com/adhamkishawi')).toBe(true)
    expect(run(validate, 'https://www.facebook.com/profile.php?id=12345')).toBe(true)
  })

  it('rejects a bare domain, http and another host, and treats empty as valid', () => {
    expect(run(validate, 'https://facebook.com')).not.toBe(true)
    expect(run(validate, 'http://facebook.com/adhamkishawi')).not.toBe(true)
    expect(run(validate, 'https://fb.com/adhamkishawi')).not.toBe(true)
    expect(run(validate, '')).toBe(true)
    expect(run(validate, 'x')).toContain('facebook.com/username')
  })
})

describe("validateSocialUrl('instagram')", () => {
  const validate = validateSocialUrl('instagram')

  it('accepts https links with or without www and a profile path', () => {
    expect(run(validate, 'https://instagram.com/adham')).toBe(true)
    expect(run(validate, 'https://www.instagram.com/adham/')).toBe(true)
  })

  it('rejects a bare domain and another host, and treats empty as valid', () => {
    expect(run(validate, 'https://instagram.com')).not.toBe(true)
    expect(run(validate, 'https://instagr.am/adham')).not.toBe(true)
    expect(run(validate, null)).toBe(true)
    expect(run(validate, 'x')).toContain('instagram.com/username')
  })
})

describe('save hooks', () => {
  it('lowercaseTrim trims and lowercases the email on save', () => {
    expect(call(lowercaseTrim, '  AdhamKishawi@GMAIL.com  ')).toBe('adhamkishawi@gmail.com')
  })

  it('lowercaseTrim leaves non-string values untouched', () => {
    expect(call(lowercaseTrim, undefined)).toBeUndefined()
  })

  it('trimToEmpty trims social URLs so whitespace-only becomes empty', () => {
    expect(call(trimToEmpty, '   ')).toBe('')
    expect(call(trimToEmpty, ' https://github.com/x ')).toBe('https://github.com/x')
    expect(call(trimToEmpty, null)).toBeNull()
  })
})
