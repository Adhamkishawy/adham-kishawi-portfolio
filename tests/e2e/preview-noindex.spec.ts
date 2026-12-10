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

test.skip(!process.env.E2E_BASE_URL, 'preview-only: set E2E_BASE_URL to the deployed Worker URL')

test.describe('preview noindex (FR-025 / SC-007a)', () => {
  test('non-canonical host gets the X-Robots-Tag header and the robots meta', async ({ page }) => {
    const response = await page.goto('/en')

    expect(response?.status()).toBe(200)
    expect(response?.headers()['x-robots-tag']).toBe('noindex, nofollow')
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow')
  })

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
    await expect(page.locator('main h1')).toHaveText('Page not found')
    await expect(page.locator('main a')).toHaveAttribute('href', '/en')
  })
})
