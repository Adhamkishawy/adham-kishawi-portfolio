import { expect, test } from '@playwright/test'

/**
 * Feature 009 "Ask me" (Tier 1): a visitor's question goes to the FAQ search
 * via `?q=`; the server renders the filtered answers (so it works without
 * JS), and "Ask Adham directly" carries the question to the contact form.
 *
 * Runs against the seeded admin server (3101), like the US2 FAQ tests: it is
 * the only server holding the deterministic FAQ fixtures
 * (tests/e2e/admin/seed-e2e.ts → one pricing entry, one technical entry).
 */
const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3101'
const AGAINST_SEED = !process.env.E2E_BASE_URL

test.use({ baseURL: BASE_URL })

test.describe('009 Ask me — FAQ question prefill and hand-off', () => {
  test.skip(!AGAINST_SEED, 'needs the deterministic e2e seed fixtures')

  test.beforeEach(({}, testInfo) => {
    test.skip(
      !['en-desktop', 'ar-desktop'].includes(testInfo.project.name),
      'one desktop run per locale is enough for this flow',
    )
    test.setTimeout(120_000)
  })

  test('a natural question in ?q= shows only the matching answer and offers the contact hand-off', async ({
    page,
  }, testInfo) => {
    const ar = testInfo.project.name === 'ar-desktop'
    const question = ar ? 'الموقع بكام؟' : 'how much does a website cost?'
    await page.goto(`/${ar ? 'ar' : 'en'}/faq?q=${encodeURIComponent(question)}`, {
      timeout: 90_000,
    })

    const main = page.locator('main:visible')
    await expect(page.locator('#faq-search-input')).toHaveValue(question)
    await expect(main.locator('h2')).toHaveCount(1)
    await expect(main.locator('h2').first()).toHaveText(ar ? 'الأسعار' : 'Pricing')
    await expect(main).not.toContainText(ar ? 'بتشتغل بأي تقنيات؟' : 'Which stack do you ship?')

    const askDirect = main
      .locator('[data-faq-ask-direct]')
      .getByRole('link', { name: ar ? 'اسأل أدهم مباشرةً' : 'Ask Adham directly' })
    await expect(askDirect).toBeVisible()
    // The WhatsApp option carries the same question when a phone is set.
    const whatsapp = main.locator('[data-faq-ask-direct] a[href^="https://wa.me/"]')
    if ((await whatsapp.count()) > 0) {
      await expect(whatsapp).toHaveAttribute(
        'href',
        new RegExp(`text=${encodeURIComponent(question).replace(/[?]/g, '\\?')}`),
      )
    }
    await askDirect.click()
    await expect(page).toHaveURL(/\/contact\?intent=other&message=/, { timeout: 20_000 })
    await expect(page.locator('main:visible textarea[name="message"]')).toHaveValue(question)
  })

  test('without JavaScript the GET form still searches on the server', async ({
    browser,
  }, testInfo) => {
    const ar = testInfo.project.name === 'ar-desktop'
    const context = await browser.newContext({ baseURL: BASE_URL, javaScriptEnabled: false })
    const page = await context.newPage()
    try {
      await page.goto(`/${ar ? 'ar' : 'en'}/faq`, { timeout: 90_000 })
      const main = page.locator('main')
      await expect(main.locator('h2')).toHaveCount(2)

      await page.locator('#faq-search-input').fill(ar ? 'تقنيات' : 'stack')
      await page.locator('#faq-search-input').press('Enter')
      await expect(page).toHaveURL(/\/faq\?q=/, { timeout: 20_000 })
      await expect(main.locator('h2')).toHaveCount(1)
      await expect(main.locator('h2').first()).toHaveText(ar ? 'التقني' : 'Technical')
    } finally {
      await context.close()
    }
  })

  test('typing filters instantly; clearing brings every topic back', async ({ page }, testInfo) => {
    const ar = testInfo.project.name === 'ar-desktop'
    await page.goto(`/${ar ? 'ar' : 'en'}/faq`, { timeout: 90_000 })
    const main = page.locator('main:visible')
    const input = page.locator('#faq-search-input')

    await input.fill(ar ? 'سعر' : 'price')
    await expect(main.locator('h2')).toHaveCount(1)
    await expect(page).toHaveURL(/\/faq$/) // no reload with JS on

    await page.getByRole('link', { name: ar ? 'مسح البحث' : 'Clear search' }).click()
    await expect(input).toHaveValue('')
    await expect(main.locator('h2')).toHaveCount(2)
    await expect(main.locator('[data-faq-ask-direct]')).toHaveCount(0)
  })
})
