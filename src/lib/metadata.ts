import type { Metadata } from 'next'

import type { Locale } from '@/i18n/routing'

/**
 * Shared localized page metadata (T023, contracts/routes.md §5): one helper
 * for every public route's `generateMetadata`, producing exactly the shape the
 * root layout already emits (title, description, metadataBase, canonical +
 * hreflang alternates, robots).
 */

export type BuildPageMetadataArgs = {
  locale: Locale
  /**
   * In-locale path of the page, without query string ('/' for home,
   * '/work', '/work/<slug>'). Defaults to '/'.
   */
  path?: string
  title: string
  description: string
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
  const siteUrl = process.env.PUBLIC_SITE_URL?.trim()
  const suffix = path === '/' ? '' : path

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
  }
}
