import { existsSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import {
  OG_IMAGE_HEIGHT,
  OG_IMAGE_WIDTH,
  buildPageMetadata,
  ogImagePath,
} from '@/lib/metadata'

// metadata.ts has no runtime imports (next and @/i18n/routing are type-only),
// so unlike public-settings.test.ts no @payload-config mock is needed here.


const ENV_KEYS = ['PUBLIC_SITE_URL', 'SITE_ORIGIN', 'SITE_INDEXABLE'] as const
const savedEnv: Record<string, string | undefined> = {}

function setEnv(key: string, value: string | undefined): void {
  if (value === undefined) delete process.env[key]
  else process.env[key] = value
}

beforeEach(() => {
  for (const key of ENV_KEYS) savedEnv[key] = process.env[key]
  for (const key of ENV_KEYS) setEnv(key, undefined)
})

afterEach(() => {
  for (const key of ENV_KEYS) setEnv(key, savedEnv[key])
})

describe('the sharing pictures', () => {
  it.each(['en', 'ar'] as const)('%s exists on disk within the size budget', (locale) => {
    const file = fileURLToPath(new URL(`../../public${ogImagePath(locale)}`, import.meta.url))
    expect(existsSync(file)).toBe(true)

    const { size } = statSync(file)
    expect(size).toBeGreaterThan(10_000)
    expect(size).toBeLessThan(220_000)
  })
})

describe('buildPageMetadata', () => {
  it('emits full bilingual OpenGraph and Twitter summary_large_image metadata for en', () => {
    setEnv('SITE_INDEXABLE', 'true')
    setEnv('SITE_ORIGIN', 'https://example.com')
    const title = 'Adham Kishawi — Web Developer'
    const md = buildPageMetadata({ locale: 'en', title, description: 'Intro copy.' })

    expect(md.title).toBe(title)
    // `type`/`card` sit on discriminated union members of Next's Metadata
    // types, so assert them through toMatchObject instead of property access.
    expect(md.openGraph).toMatchObject({ type: 'website' })
    expect(md.openGraph?.locale).toBe('en_US')
    expect(md.openGraph?.alternateLocale).toContain('ar_EG')
    expect(md.openGraph?.url).toBe('/en')
    expect(md.openGraph?.title).toBe(title)
    expect(md.openGraph?.description).toBe('Intro copy.')
    expect(md.openGraph?.images).toEqual([
      { url: '/og-en.jpg', width: OG_IMAGE_WIDTH, height: OG_IMAGE_HEIGHT, alt: title },
    ])
    expect(md.twitter).toMatchObject({ card: 'summary_large_image' })
    expect(md.twitter?.title).toBe(title)
    expect(md.twitter?.images).toEqual(['/og-en.jpg'])
    expect(md.alternates?.canonical).toBe('/en')
  })

  it('builds the ar subpage canonical and OpenGraph URLs', () => {
    const md = buildPageMetadata({
      locale: 'ar',
      path: '/faq',
      title: 'الأسئلة الشائعة',
      description: 'وصف تجريبي.',
    })

    expect(md.openGraph).toMatchObject({ type: 'website' })
    expect(md.openGraph?.locale).toBe('ar_EG')
    expect(md.openGraph?.alternateLocale).toContain('en_US')
    expect(md.alternates?.canonical).toBe('/ar/faq')
    expect(md.openGraph?.url).toBe('/ar/faq')
  })

  it('keeps a clean metadata shape when description is omitted', () => {
    const md = buildPageMetadata({ locale: 'en', title: 'No description route' })

    expect(md.title).toBe('No description route')
    expect(md.description).toBeUndefined()
    expect(md.openGraph?.title).toBe('No description route')
    expect(md.openGraph?.description).toBeUndefined()
    expect(md.twitter?.description).toBeUndefined()
    expect(md.alternates?.canonical).toBe('/en')
  })

  it('leaves the social image out when no absolute origin is known', () => {
    const md = buildPageMetadata({ locale: 'en', title: 't' })
    expect(md.openGraph?.images).toBeUndefined()
    expect(md.twitter).toMatchObject({ card: 'summary' })
    expect(md.twitter?.images).toBeUndefined()
  })

  it('prefers SITE_ORIGIN over PUBLIC_SITE_URL for metadataBase', () => {
    setEnv('PUBLIC_SITE_URL', 'http://localhost:3100')
    setEnv('SITE_ORIGIN', 'https://adham.example/')
    expect(String(buildPageMetadata({ locale: 'en', title: 't' }).metadataBase)).toBe(
      'https://adham.example/',
    )
  })

  it('uses PUBLIC_SITE_URL as metadataBase when present', () => {
    setEnv('PUBLIC_SITE_URL', 'https://example.com')
    const md = buildPageMetadata({ locale: 'en', title: 't' })

    // metadataBase is `string | URL`; buildPageMetadata always stores a URL
    // instance, whose string form is the normalized href.
    expect(String(md.metadataBase)).toBe('https://example.com/')
  })

  it('leaves metadataBase unset when PUBLIC_SITE_URL is missing or blank', () => {
    setEnv('PUBLIC_SITE_URL', undefined)
    expect(buildPageMetadata({ locale: 'en', title: 't' }).metadataBase).toBeUndefined()

    setEnv('PUBLIC_SITE_URL', '   ')
    expect(buildPageMetadata({ locale: 'en', title: 't' }).metadataBase).toBeUndefined()
  })

  it('derives robots from SITE_INDEXABLE', () => {
    setEnv('SITE_INDEXABLE', 'true')
    expect(buildPageMetadata({ locale: 'en', title: 't' }).robots).toEqual({
      index: true,
      follow: true,
    })

    setEnv('SITE_INDEXABLE', 'false')
    expect(buildPageMetadata({ locale: 'en', title: 't' }).robots).toEqual({
      index: false,
      follow: false,
    })
  })

  it('lets indexableOverride win over SITE_INDEXABLE', () => {
    setEnv('SITE_INDEXABLE', 'true')
    expect(
      buildPageMetadata({ locale: 'en', title: 't', indexableOverride: false }).robots,
    ).toEqual({ index: false, follow: false })

    setEnv('SITE_INDEXABLE', 'false')
    expect(
      buildPageMetadata({
        locale: 'ar',
        path: '/work/secret-slug',
        title: 't',
        indexableOverride: true,
      }).robots,
    ).toEqual({ index: true, follow: true })
  })
})
