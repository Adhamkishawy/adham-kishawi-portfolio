import type { MetadataRoute } from 'next'

// Empty until launch: both SITE_INDEXABLE='true' and CANONICAL_HOST must be set
// for the build (this file is prerendered at build time). robots.ts only links
// here when the request host is the canonical host.
export default function sitemap(): MetadataRoute.Sitemap {
  // The wrangler-generated env types narrow SITE_INDEXABLE to the current literal
  // ("false"); it becomes "true" at launch, so read it as a plain string.
  const indexable = String(process.env.SITE_INDEXABLE) === 'true'
  const canonicalHost = (process.env.CANONICAL_HOST ?? '').trim().toLowerCase()

  if (!indexable || !canonicalHost) {
    return []
  }

  const en = `https://${canonicalHost}/en`
  const ar = `https://${canonicalHost}/ar`

  return [
    {
      url: en,
      alternates: { languages: { en, ar } },
    },
    {
      url: ar,
      alternates: { languages: { en, ar } },
    },
  ]
}
