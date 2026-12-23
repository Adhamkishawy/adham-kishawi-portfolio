import { expect, test } from '@playwright/test'

/**
 * 010: install metadata and the page-level security headers. Fixture-free, so
 * it also runs against a deployed preview (E2E_BASE_URL).
 */
test.describe('010 manifest, icons and headers', () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== 'en-desktop', 'site-wide metadata: one project is enough')
  })

  test('the web manifest and its icons are served and linked', async ({ page, request }) => {
    await page.goto('/en', { timeout: 90_000 })

    const manifestHref = await page.locator('link[rel="manifest"]').getAttribute('href')
    expect(manifestHref).toBeTruthy()
    const manifest = await request.get(manifestHref!)
    expect(manifest.status()).toBe(200)
    const body = (await manifest.json()) as {
      name: string
      icons: { src: string; purpose?: string }[]
    }
    expect(body.name.length).toBeGreaterThan(0)
    expect(body.icons.some((icon) => icon.purpose === 'maskable')).toBe(true)
    for (const icon of body.icons) {
      const res = await request.get(icon.src)
      expect(res.status(), icon.src).toBe(200)
      expect(res.headers()['content-type']).toContain('image/png')
    }

    const appleHref = await page
      .locator('link[rel="apple-touch-icon"]')
      .first()
      .getAttribute('href')
    expect(appleHref).toBeTruthy()
    expect((await request.get(appleHref!)).status()).toBe(200)
  })

  test('public pages refuse framing by other sites and switch off unused device APIs', async ({
    request,
  }) => {
    const res = await request.get('/en', { timeout: 90_000 })
    expect(res.status()).toBe(200)
    const headers = res.headers()
    expect(headers['x-frame-options']).toBe('SAMEORIGIN')
    expect(headers['content-security-policy']).toContain("frame-ancestors 'self'")
    expect(headers['permissions-policy']).toContain('camera=()')
  })
})
