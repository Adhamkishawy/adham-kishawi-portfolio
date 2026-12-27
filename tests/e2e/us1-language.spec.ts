import { expect, test, type Page } from '@playwright/test'

// T028 (US1): the six acceptance scenarios from tasks.md / quickstart.md §5.
// Runs in all four projects (en-desktop, ar-desktop, mobile-360, reduced-motion):
// detection assertions override Accept-Language per test, so the project locale
// only matters for the default-English cases.

const ARABIC = /[؀-ۿ]/

function baseURL(): string {
  const url = test.info().project.use.baseURL
  if (!url) throw new Error('playwright `use.baseURL` is not configured')
  return url
}

/**
 * The footer contact/social anchors (ContactLinks tags each with
 * `data-channel`). Not `footer ul a`: the footer also lists the localized
 * FAQ/privacy page links, which legitimately differ between /en and /ar.
 */
async function footerContactHrefs(page: Page): Promise<string[]> {
  return page.locator('footer a[data-channel]').evaluateAll((anchors) =>
    anchors.map((a) => (a as HTMLAnchorElement).getAttribute('href') ?? ''),
  )
}

/** The decoded `text` query of the WhatsApp link, or null when absent. */
async function whatsappPrefill(page: Page): Promise<string | null> {
  const href = await page
    .locator('footer a[href^="https://wa.me/"]')
    .first()
    .getAttribute('href')
  if (!href) return null
  return decodeURIComponent(new URL(href).searchParams.get('text') ?? '')
}

// ---------------------------------------------------------------------------
// 1 + 2. `/` resolves the visitor's language (Accept-Language).
// ---------------------------------------------------------------------------

// NOTE: these scenarios assert the server's redirect decision directly with
// an API request instead of a browser: the projects set `locale` which Chromium
// turns into a browser-level Accept-Language that overrides context-level
// extraHTTPHeaders, so a browser cannot reliably send the header under test.
// The fresh `request` context sends exactly the headers below and no cookies.
test.describe('`/` language detection', () => {
  for (const [name, acceptLanguage, expected] of [
    ['Accept-Language: ar', 'ar', '/ar'],
    ['Accept-Language: ar-EG (regional)', 'ar-EG', '/ar'],
    ['Accept-Language: fr', 'fr', '/en'],
    ['Accept-Language: fr, ar;q=0.9, en;q=0.8', 'fr, ar;q=0.9, en;q=0.8', '/ar'],
  ] as const) {
    test(`${name} → redirects to ${expected}`, async ({ request }) => {
      const response = await request.get('/', {
        headers: { 'Accept-Language': acceptLanguage },
        maxRedirects: 0,
      })
      expect([307, 308]).toContain(response.status())
      expect(response.headers().location ?? '').toMatch(new RegExp(`${expected}$`))
    })
  }
})

// ---------------------------------------------------------------------------
// 3 + 4. The language switch and the NEXT_LOCALE cookie.
// ---------------------------------------------------------------------------

test.describe('language switch', () => {
  test('links to the same page in the other locale and sets NEXT_LOCALE', async ({ page }) => {
    await page.goto('/en')

    const switchLink = page.locator('header a[hreflang="ar"]')
    await expect(switchLink).toHaveAttribute('href', /\/ar$/)
    await expect(switchLink).toHaveAttribute('lang', 'ar')

    await switchLink.click()
    await expect(page).toHaveURL(/\/ar$/)
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar')

    // The middleware remembers the choice for return visits (data-model.md §3).
    const cookie = (await page.context().cookies()).find((c) => c.name === 'NEXT_LOCALE')
    expect(cookie?.value).toBe('ar')
  })

  test('a return visit to `/` lands on the chosen language', async ({ page }) => {
    await page.goto('/en')
    await page.locator('header a[hreflang="ar"]').click()
    await expect(page).toHaveURL(/\/ar$/)

    await page.goto('/')
    await expect(page).toHaveURL(/\/ar$/)
  })

  test('a direct /ar link wins over an en cookie', async ({ page }) => {
    await page.context().addCookies([
      { name: 'NEXT_LOCALE', value: 'en', url: baseURL() },
    ])
    await page.goto('/ar')
    await expect(page).toHaveURL(/\/ar$/)
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
    await expect(page.locator('main h1')).toContainText(ARABIC)
  })
})

// ---------------------------------------------------------------------------
// 5. Footer contact/social links, WhatsApp prefill in the page language.
// ---------------------------------------------------------------------------

test.describe('footer links', () => {
  test('Home gives each channel once: address and WhatsApp in the letter, the rest below it', async ({ page }) => {
    await page.goto('/en')
    for (const channel of ['a[href^="mailto:"]', 'a[href^="https://wa.me/"]']) {
      await expect(page.locator(`#contact ${channel}`)).toHaveCount(1)
      await expect(page.locator(`footer ${channel}`)).toHaveCount(0)
    }
    await expect(page.locator('footer a[href^="tel:+"]')).toHaveCount(1)
  })

  test('contact and social links are present and well-formed in both locales', async ({ page }) => {
    await page.goto('/en/services')
    const enHrefs = await footerContactHrefs(page)
    expect(enHrefs.some((href) => href.startsWith('mailto:'))).toBe(true)
    expect(enHrefs.some((href) => href.startsWith('tel:+'))).toBe(true)
    expect(enHrefs.filter((href) => href.startsWith('https://')).length).toBeGreaterThanOrEqual(2)

    // The footer dock is icon-only (d4cf974): no visible number to isolate in a
    // <bdi>, so the phone link carries the number in its accessible name.
    await expect(page.locator('footer a[href^="tel:+"]')).toHaveAccessibleName(/\+\d{6,}/)

    await page.goto('/ar/services')
    const arHrefs = await footerContactHrefs(page)
    // Same underlying data in both locales (only the WhatsApp prefill may differ).
    expect(arHrefs.filter((href) => !href.includes('wa.me'))).toEqual(
      enHrefs.filter((href) => !href.includes('wa.me')),
    )
  })

  test('the WhatsApp prefill is in the page language', async ({ page }) => {
    await page.goto('/en/services')
    const english = await whatsappPrefill(page)
    expect(english).toBeTruthy()
    expect(english).not.toMatch(ARABIC)

    await page.goto('/ar/services')
    const arabic = await whatsappPrefill(page)
    expect(arabic).toBeTruthy()
    expect(arabic).toMatch(ARABIC)

    // Localized, not just copied.
    expect(arabic).not.toBe(english)
  })
})

// ---------------------------------------------------------------------------
// 6. Localized 404 with a real HTTP 404.
// ---------------------------------------------------------------------------

test.describe('localized 404', () => {
  // KNOWN DEV BEHAVIOUR: in `pnpm dev` the proxy rewrite in src/proxy.ts makes
  // /<locale>/missing answer HTTP 404 (on the deployed Worker OpenNext serves
  // the prerendered page with 200 — a recorded known issue, not testable here).
  test('/en/missing answers 404 with the English not-found page', async ({ page }) => {
    const response = await page.goto('/en/missing')
    expect(response?.status()).toBe(404)
    expect(response?.headers()['content-language']).toBe('en')
    await expect(page.locator('main h1')).toHaveAccessibleName('Page not found')
    await expect(page.locator('main a')).toHaveAttribute('href', '/en')
  })

  test('/ar/missing answers 404 with the Arabic not-found page', async ({ page }) => {
    const response = await page.goto('/ar/missing')
    expect(response?.status()).toBe(404)
    expect(response?.headers()['content-language']).toBe('ar')
    await expect(page.locator('main h1')).toHaveAccessibleName('الصفحة دي مش موجودة')
    await expect(page.locator('main a')).toHaveAttribute('href', '/ar')
  })
})

// ---------------------------------------------------------------------------
// 7. Everything works without JavaScript (FR-009).
// ---------------------------------------------------------------------------

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('content renders and links still work', async ({ page }) => {
    await page.goto('/en')
    await expect(page.locator('main h1')).toBeVisible()
    await expect(page.locator('main p').first()).not.toBeEmpty()

    // The switch is a real <a>: present with the right target, and clickable.
    const switchLink = page.locator('header a[hreflang="ar"]')
    await expect(switchLink).toHaveAttribute('href', /\/ar$/)
    await switchLink.click()
    await expect(page).toHaveURL(/\/ar$/)
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')

    // Contact links are plain anchors too.
    await expect(page.locator('#contact a[href^="mailto:"]')).toHaveCount(1)
    await expect(page.locator('footer a[href^="tel:+"]')).toHaveCount(1)
  })
})
