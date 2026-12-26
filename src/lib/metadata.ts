import type { Metadata } from 'next'

import type { Locale } from '@/i18n/routing'
import { siteOrigin } from '@/lib/site-origin'

/**
 * Shared localized page metadata (T023, contracts/routes.md §5): one helper
 * for every public route's `generateMetadata`, producing exactly the shape the
 * root layout already emits (title, description, metadataBase, canonical +
 * hreflang alternates, robots) plus the bilingual OpenGraph/Twitter card built
 * on the site's opening scene, his name beside the lit window, one picture per
 * language (public/og-en.jpg, public/og-ar.jpg).
 */

/** Photographed from Home's first frame at 1200 × 630, header and buttons left out. */
export const ogImagePath = (locale: Locale) => `/og-${locale}.jpg`
export const OG_IMAGE_WIDTH = 1200
export const OG_IMAGE_HEIGHT = 630

export type BuildPageMetadataArgs = {
  locale: Locale
  /**
   * In-locale path of the page, without query string ('/' for home,
   * '/work', '/work/<slug>'). Defaults to '/'.
   */
  path?: string
  title: string
  /**
   * Optional so the root layout can pass `s?.owner.intro` (undefined when the
   * data store is down) without breaking the metadata shape.
   */
  description?: string
  /**
   * Forces the robots decision regardless of SITE_INDEXABLE — e.g. a draft or
   * unknown case-study slug that will `notFound()` must stay unindexed
   * (contracts/routes.md §5).
   */
  indexableOverride?: boolean
}

export function buildPageMetadata({
  locale,
  path = '/',
  title,
  description,
  indexableOverride,
}: BuildPageMetadataArgs): Metadata {
  const siteUrl = siteOrigin()
  const suffix = path === '/' ? '' : path
  // Social cards need an absolute image URL; without a known origin Next would
  // resolve it against localhost, so leave the image out instead.
  const ogImages = siteUrl
    ? [{ url: ogImagePath(locale), width: OG_IMAGE_WIDTH, height: OG_IMAGE_HEIGHT, alt: title }]
    : undefined

  // NOTE (same reasoning as the root layout): SITE_INDEXABLE must be set to
  // 'true' **for the build** at launch — it is baked into the prerendered HTML,
  // so never read the request host here. The per-host protection is the
  // X-Robots-Tag header set in src/proxy.ts.
  const indexable = indexableOverride ?? String(process.env.SITE_INDEXABLE) === 'true'

  return {
    title,
    description,
    metadataBase: siteUrl ? new URL(siteUrl) : undefined,
    alternates: {
      canonical: `/${locale}${suffix}`,
      languages: {
        en: `/en${suffix}`,
        ar: `/ar${suffix}`,
        'x-default': `/en${suffix}`,
      },
    },
    robots: { index: indexable, follow: indexable },
    openGraph: {
      type: 'website',
      locale: locale === 'ar' ? 'ar_EG' : 'en_US',
      alternateLocale: [locale === 'ar' ? 'en_US' : 'ar_EG'],
      url: `/${locale}${suffix}`,
      title,
      description,
      images: ogImages,
    },
    twitter: {
      card: ogImages ? 'summary_large_image' : 'summary',
      title,
      description,
      images: ogImages ? [ogImagePath(locale)] : undefined,
    },
  }
}
