import type { MetadataRoute } from 'next'
import { headers } from 'next/headers'

// `robots.ts` is a special Route Handler; reading the request host through
// `headers()` is the documented Request-time API for it, so this runs per
// request instead of being baked in at build time.
//
// Before launch, or on any non-canonical (preview) host, we still `Allow: /`
// for every agent: a Disallow would stop crawlers from fetching the pages and
// seeing the X-Robots-Tag: noindex header that src/proxy.ts adds per host
// (FR-025). The sitemap is only advertised on the canonical host once
// SITE_INDEXABLE is 'true'.
export default async function robots(): Promise<MetadataRoute.Robots> {
  // The wrangler-generated env types narrow SITE_INDEXABLE to the current literal
  // ("false"); it becomes "true" at launch, so read it as a plain string.
  const indexable = String(process.env.SITE_INDEXABLE) === 'true'
  const canonicalHost = (process.env.CANONICAL_HOST ?? '').trim().toLowerCase()
  const requestHost = ((await headers()).get('host') ?? '').trim().toLowerCase()

  if (indexable && canonicalHost && requestHost === canonicalHost) {
    return {
      rules: { userAgent: '*', allow: '/' },
      sitemap: `https://${canonicalHost}/sitemap.xml`,
    }
  }

  return { rules: { userAgent: '*', allow: '/' } }
}
