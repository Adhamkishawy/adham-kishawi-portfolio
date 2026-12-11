import type { MetadataRoute } from 'next'

import { getPublishedProjectSlugsSafe } from '@/lib/content/projects'

// T054 (US2, contracts/routes.md §5): all 7 static localized routes plus every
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
  const languages = { en, ar, 'x-default': en }

  const entries: MetadataRoute.Sitemap = []

  // The 7 static public routes in both locales.
  for (const path of ['', '/work', '/about', '/services', '/resume', '/faq', '/privacy']) {
    entries.push(
      { url: `${en}${path}`, alternates: { languages } },
      { url: `${ar}${path}`, alternates: { languages } },
    )
  }

  // Every published case study (drafts never enter the sitemap, FR-018; the
  // slug reader is a 'use cache' function, safe to call during prerender).
  const slugs = await getPublishedProjectSlugsSafe()
  for (const slug of slugs) {
    entries.push(
      { url: `${en}/work/${slug}`, alternates: { languages } },
      { url: `${ar}/work/${slug}`, alternates: { languages } },
    )
  }

  return entries
}
