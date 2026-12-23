/**
 * The public site's absolute origin (e.g. `https://adham-kishawi.com`), used
 * for canonical, hreflang and social-card URLs and the résumé's website line.
 *
 * `SITE_ORIGIN` is the deployed value (wrangler.jsonc "vars" for the Worker,
 * cloudflare.yml env for the build). `PUBLIC_SITE_URL` is the older name the
 * local dashboard also uses to find the live site for revalidation, kept as a
 * fallback. Returns `undefined` when neither is a valid http(s) URL, so callers
 * can leave absolute-only fields (like `og:image`) out instead of emitting a
 * broken relative or localhost URL.
 */
export function siteOrigin(): string | undefined {
  for (const raw of [process.env.SITE_ORIGIN, process.env.PUBLIC_SITE_URL]) {
    const value = raw?.trim()
    if (!value) continue
    try {
      const url = new URL(value)
      if (url.protocol === 'https:' || url.protocol === 'http:') {
        return url.origin
      }
    } catch {
      // Not a URL: try the next name.
    }
  }
  return undefined
}
