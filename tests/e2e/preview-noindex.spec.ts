import { expect, test } from '@playwright/test'

// T076 (FR-025, SC-007a) + the FR-008 half that needs a real Worker: these
// checks are about OpenNext/wrangler behaviour on the deployed preview
// (workers.dev), not about `next dev`, so the whole file is skipped unless
// E2E_BASE_URL points at the built site:
//
//   E2E_BASE_URL=https://<preview>.workers.dev pnpm test:e2e
//
// Before launch the Worker vars keep CANONICAL_HOST empty and the build keeps
// SITE_INDEXABLE off, so the preview host is non-canonical by construction:
// every response carries X-Robots-Tag: noindex, nofollow, the robots meta
// says the same, and robots.txt allows crawling without advertising a
// sitemap. /en/nope then proves the custom worker (worker.ts) restores the
// HTTP 404 that OpenNext would otherwise drop (spike-results.md known issue).
//
// T071: the noindex proof now covers representative Feature 002 routes, and
// the 404 proof covers deep unknown URLs under /work/* in both locales
// (robots.ts/proxy.ts already stamp X-Robots-Tag on every response).

test.skip(!process.env.E2E_BASE_URL, 'preview-only: set E2E_BASE_URL to the deployed Worker URL')

// The home pages plus one representative per Feature 002 surface (both
// locales for the Work index, EN for the rest — the shared layout renders the
// same head on every route).
const NOINDEX_ROUTES: readonly string[] = [
  '/en',
  '/ar',
  '/en/work',
  '/ar/work',
  '/en/about',
  '/en/services',
  '/en/resume',
  '/en/faq',
  '/en/privacy',
]

test.describe('preview noindex (FR-025 / SC-007a)', () => {
  for (const path of NOINDEX_ROUTES) {
    test(`${path} gets the X-Robots-Tag header and the robots meta`, async ({ page }) => {
      const response = await page.goto(path)

      expect(response?.status()).toBe(200)
      expect(response?.headers()['x-robots-tag']).toBe('noindex, nofollow')
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
        'content',
        'noindex, nofollow',
      )
    })
  }

  test('robots.txt allows crawling and lists no sitemap before launch', async ({ request }) => {
    const response = await request.get('/robots.txt')

    expect(response.status()).toBe(200)
    const body = await response.text()
    // Field names in robots.txt are case-insensitive (RFC 9309); Next writes `User-Agent`.
    expect(body).toMatch(/^user-agent: \*$/im)
    expect(body).toContain('Allow: /')
    expect(body.toLowerCase()).not.toContain('sitemap')
  })
})

test.describe('unknown page on the Worker (FR-008)', () => {
  test('/en/nope answers a real HTTP 404 with the localized page', async ({ page }) => {
    const response = await page.goto('/en/nope')

    expect(response?.status()).toBe(404)
    // The internal marker never leaks: the custom worker strips it.
    expect(response?.headers()['x-portfolio-not-found']).toBeUndefined()
    expect(response?.headers()['content-language']).toBe('en')
    await expect(page.locator('main h1')).toHaveAccessibleName('Page not found')
    await expect(page.locator('main a')).toHaveAttribute('href', '/en')
  })

  test('/en/work/nonexistent answers a real HTTP 404 with the localized page', async ({ page }) => {
    const response = await page.goto('/en/work/nonexistent')

    expect(response?.status()).toBe(404)
    expect(response?.headers()['x-robots-tag']).toBe('noindex, nofollow')
    await expect(page.locator('main h1')).toHaveAccessibleName('Page not found')
  })

  test('/ar/work/nonexistent answers a real HTTP 404 with the localized page', async ({ page }) => {
    const response = await page.goto('/ar/work/nonexistent')

    expect(response?.status()).toBe(404)
    expect(response?.headers()['x-robots-tag']).toBe('noindex, nofollow')
    await expect(page.locator('main h1')).toHaveAccessibleName('الصفحة دي مش موجودة')
  })
})
