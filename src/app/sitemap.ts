import type { MetadataRoute } from 'next'

import { getPublishedProjectSlugsSafe } from '@/lib/content/projects'

// T054 (US2, contracts/routes.md §5): all 8 static localized routes plus every
// published `/work/<slug>` — each with en/ar/x-default hreflang alternates.
// Stays empty until launch: both SITE_INDEXABLE='true' and CANONICAL_HOST must
// be set for the build (this file is prerendered at build time). robots.ts
// only links here when the request host is the canonical host.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // The wrangler-generated env types narrow SITE_INDEXABLE to the current literal
  // ("false"); it becomes "true" at launch, so read it as a plain string.
  const indexable = String(process.env.SITE_INDEXABLE) === 'true'
  const canonicalHost = (process.env.CANONICAL_HOST ?? '').trim().toLowerCase()

  if (!indexable || !canonicalHost) {
    return []
  }

  const en = `https://${canonicalHost}/en`
  const ar = `https://${canonicalHost}/ar`
  // Each entry's alternates point at the SAME page in each locale.
  const languagesFor = (path: string) => ({
    en: `${en}${path}`,
    ar: `${ar}${path}`,
    'x-default': `${en}${path}`,
  })
  const pair = (path: string): MetadataRoute.Sitemap => {
    const languages = languagesFor(path)
    return [
      { url: `${en}${path}`, alternates: { languages } },
      { url: `${ar}${path}`, alternates: { languages } },
    ]
  }

  const entries: MetadataRoute.Sitemap = []

  // Static public routes in both locales.
  for (const path of ['', '/work', '/about', '/services', '/resume', '/faq', '/contact', '/privacy']) {
    entries.push(...pair(path))
  }

  // Every published case study (drafts never enter the sitemap, FR-018; the
  // slug reader is a 'use cache' function, safe to call during prerender).
  const slugs = await getPublishedProjectSlugsSafe()
  for (const slug of slugs) {
    entries.push(...pair(`/work/${slug}`))
  }

  return entries
}
