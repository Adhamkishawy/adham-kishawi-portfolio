import type { FieldHook, TextFieldSingleValidation } from 'payload'

import { describe, expect, it } from 'vitest'

import {
  combineTextValidations,
  normalizeSlug,
  validateAltPairOnPublish,
  validateDecisionCount,
  validateAssetRef,
  validateHttpsUrl,
  validateRequiredOnPublish,
  validateSlug,
} from '@/fields/validators'

/**
 * T005 (data-model.md §1.3): Feature 002 content validators. Same calling
 * convention as validators.test.ts — `(value, { data, siblingData, req })`.
 */

/** The validation context Payload passes as the second argument of `validate`. */
type ValidationArgs = Parameters<TextFieldSingleValidation>[1]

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

const arabicArgs = (data?: Record<string, unknown>, sibling?: Record<string, unknown>): ValidationArgs =>
  args(data, sibling, 'ar')

const run = (
  validate: TextFieldSingleValidation,
  value: unknown,
  a?: ValidationArgs,
): true | string => validate(value as string | null | undefined, a ?? args()) as true | string

/** Field hooks are called with one args object; only `value` matters here. */
const call = (hook: FieldHook, value: unknown): unknown => hook({ value } as never)

describe('validateSlug (data-model.md §1.3)', () => {
  it('accepts lowercase ASCII kebab-case slugs', () => {
    for (const good of ['nextjs', 'crm-dashboard', 'proj-2', 'a', 'e-commerce-v2']) {
      expect(run(validateSlug, good)).toBe(true)
    }
  })

  it('is required: empty values are rejected', () => {
    for (const empty of ['', '   ', null, undefined]) {
      expect(run(validateSlug, empty)).not.toBe(true)
    }
  })

  it('rejects uppercase, spaces, underscores, slashes, edge hyphens, non-ASCII and symbols', () => {
    for (const bad of [
      'My-Project',
      'my project',
      'my_project',
      'foo/bar',
      '-lead',
      'trail-',
      'double--dash',
      'مشاريع',
      'a?b',
      'a.b',
    ]) {
      expect(run(validateSlug, bad)).not.toBe(true)
    }
  })

  it('explains the format in English and Egyptian Arabic', () => {
    expect(run(validateSlug, 'My Project')).toContain('my-project')
    expect(run(validateSlug, 'My Project', arabicArgs())).toContain('my-project')
    expect(run(validateSlug, 'My Project', arabicArgs())).toMatch(/[؀-ۿ]/)
  })
})

describe('normalizeSlug (beforeValidate hook)', () => {
  it('trims and lowercases on save', () => {
    expect(call(normalizeSlug, '  CRM-Dashboard ')).toBe('crm-dashboard')
  })

  it('leaves non-string values untouched', () => {
    expect(call(normalizeSlug, undefined)).toBeUndefined()
  })
})

describe('validateHttpsUrl (data-model.md §1.3)', () => {
  it('treats empty as valid (optional)', () => {
    for (const empty of ['', '   ', null, undefined]) {
      expect(run(validateHttpsUrl, empty)).toBe(true)
    }
  })

  it('accepts clean https URLs', () => {
    expect(run(validateHttpsUrl, 'https://example.com')).toBe(true)
    expect(run(validateHttpsUrl, 'https://example.com/path?x=1#frag')).toBe(true)
    expect(run(validateHttpsUrl, 'https://sub.example.co.uk/deep/path/')).toBe(true)
  })

  it('rejects http, other schemes, bare hosts, whitespace/control chars and javascript:/data:', () => {
    for (const bad of [
      'http://example.com',
      'example.com',
      'ftp://example.com',
      'https:// example.com',
      'https://exa\tmple.com',
      'javascript:alert(1)',
      'data:text/html;base64,SGVsbG8=',
      'https://',
    ]) {
      expect(run(validateHttpsUrl, bad)).not.toBe(true)
    }
  })

  it('names the https:// requirement in both languages', () => {
    expect(run(validateHttpsUrl, 'http://example.com')).toContain('https://')
    expect(run(validateHttpsUrl, 'http://example.com', arabicArgs())).toContain('https://')
    expect(run(validateHttpsUrl, 'http://example.com', arabicArgs())).toMatch(/[؀-ۿ]/)
  })
})

describe('validateAssetRef (data-model.md §1.3)', () => {
  it('treats empty as valid (optional)', () => {
    for (const empty of ['', '   ', null, undefined]) {
      expect(run(validateAssetRef, empty)).toBe(true)
    }
  })

  it('accepts safe site-hosted paths', () => {
    for (const good of ['/images/work/proj-1.webp', '/cv/adham-kishawi-en.pdf', '/a']) {
      expect(run(validateAssetRef, good)).toBe(true)
    }
  })

  it('accepts secure https URLs', () => {
    expect(run(validateAssetRef, 'https://cdn.example.com/media/x.webp')).toBe(true)
  })

  it('rejects http, protocol-relative paths, traversal, dangerous schemes, whitespace, queries and fragments', () => {
    for (const bad of [
      'http://example.com/x',
      '//evil.com/x',
      '/../secret',
      '/a/../b',
      '/a/..',
      'javascript:alert(1)',
      'data:text/html;base64,SGVsbG8=',
      '/file name.pdf',
      '/x\t',
      'images/x.png',
      '/',
      '/a\\b',
      '/a?x=1',
      '/a#frag',
    ]) {
      expect(run(validateAssetRef, bad)).not.toBe(true)
    }
  })

  it('explains both accepted forms in both languages', () => {
    expect(run(validateAssetRef, '//evil.com/x')).toContain('https://')
    expect(run(validateAssetRef, '//evil.com/x', arabicArgs())).toContain('https://')
    expect(run(validateAssetRef, '//evil.com/x', arabicArgs())).toMatch(/[؀-ۿ]/)
  })
})

describe('validateRequiredOnPublish (data-model.md §1.2)', () => {
  const validate = validateRequiredOnPublish({
    en: 'Add the year.',
    ar: 'لازم تكتب السنة.',
  })

  it('allows drafts and status-less documents to stay empty', () => {
    expect(run(validate, '', args({ status: 'draft' }))).toBe(true)
    expect(run(validate, undefined, args())).toBe(true)
  })

  it('requires a value once status is published', () => {
    expect(run(validate, '', args({ status: 'published' }))).toBe('Add the year.')
    expect(run(validate, '2026', args({ status: 'published' }))).toBe(true)
  })

  it('says the message in the dashboard language', () => {
    expect(run(validate, '  ', args({ status: 'published' }, undefined, 'ar'))).toBe('لازم تكتب السنة.')
  })
})

describe('validateDecisionCount (spec 002 FR-007)', () => {
  const run = (value: unknown, status: string) =>
    validateDecisionCount(
      value as never,
      { data: { status }, maxRows: 4, req: { t: (key: string) => key, i18n: { language: 'en' } } } as never,
    )

  it('publishes with none or with two to four, never with one', () => {
    expect(run([], 'published')).toBe(true)
    expect(run(undefined, 'published')).toBe(true)
    expect(run([{}, {}], 'published')).toBe(true)
    expect(run([{}], 'published')).toMatch(/second decision/)
    expect(run(1, 'published')).toMatch(/second decision/)
  })

  it('lets a draft hold one, and keeps the four-row limit', () => {
    expect(run([{}], 'draft')).toBe(true)
    expect(run([{}, {}, {}, {}, {}], 'draft')).not.toBe(true)
  })
})

describe('validateAltPairOnPublish (FR-025)', () => {
  const fullAlt = { alt: { en: 'Dashboard screenshot', ar: 'لقطة من لوحة التحكم' } }

  it('ignores an empty src, drafts and status-less documents', () => {
    const validate = validateAltPairOnPublish({ altField: 'alt' })
    expect(run(validate, '', args({ status: 'published' }, fullAlt))).toBe(true)
    expect(run(validate, '/x.webp', args({ status: 'draft' }, {}))).toBe(true)
    expect(run(validate, '/x.webp', args(undefined, {}))).toBe(true)
  })

  it('requires both alt languages once the src is set on publish', () => {
    const validate = validateAltPairOnPublish({ altField: 'alt' })
    expect(run(validate, '/x.webp', args({ status: 'published' }, {}))).not.toBe(true)
    expect(
      run(validate, '/x.webp', args({ status: 'published' }, { alt: { en: 'only', ar: '' } })),
    ).not.toBe(true)
    expect(run(validate, '/x.webp', args({ status: 'published' }, fullAlt))).toBe(true)
  })

  it('skips rows whose kind is not the required kind (videos need no alt)', () => {
    const validate = validateAltPairOnPublish({ altField: 'alt', kindField: 'kind', requiredKind: 'image' })
    expect(run(validate, '/clip.mp4', args({ status: 'published' }, { kind: 'video' }))).toBe(true)
    expect(run(validate, '/shot.webp', args({ status: 'published' }, { kind: 'image' }))).not.toBe(true)
  })

  it('enforces always for globals (AboutProfile has no status)', () => {
    const validate = validateAltPairOnPublish({ altField: 'photoAlt', enforce: 'always' })
    expect(run(validate, '/me.webp', args(undefined, { photoAlt: {} }))).not.toBe(true)
    expect(run(validate, '/me.webp', args(undefined, { photoAlt: { en: 'Adham', ar: 'أدهم' } }))).toBe(true)
    expect(run(validate, '', args(undefined, {}))).toBe(true)
  })

  it('names the missing alt pair in both languages', () => {
    const validate = validateAltPairOnPublish({ altField: 'alt' })
    expect(run(validate, '/x.webp', args({ status: 'published' }, {}))).toContain('alt')
    expect(run(validate, '/x.webp', args({ status: 'published' }, {}, 'ar'))).toContain('النص البديل')
  })
})

describe('combineTextValidations', () => {
  it('runs every validation in order and returns the first error', () => {
    const validate = combineTextValidations(
      validateAssetRef,
      validateAltPairOnPublish({ altField: 'alt' }),
    )
    expect(run(validate, 'javascript:boom', args({ status: 'published' }, { alt: { en: 'x', ar: 'y' } }))).not.toBe(true)
    expect(run(validate, '/ok.webp', args({ status: 'published' }, {}))).not.toBe(true)
    expect(run(validate, '/ok.webp', args({ status: 'published' }, { alt: { en: 'x', ar: 'y' } }))).toBe(true)
  })
})
