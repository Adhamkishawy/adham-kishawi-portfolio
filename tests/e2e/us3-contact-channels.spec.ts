import { expect, test } from '@playwright/test'

import { login } from './helpers/login'

// 004 US3 (T024, test-first): the always-SSR channels beside the form —
// WhatsApp deep link with the dashboard prefill, copy-email with announced
// feedback, full usability with JavaScript disabled, the Home band linking
// to /contact (FR-016), and dashboard edits propagating within 60 s (SC-007).
// The propagation scenario rides the seeded 3101 admin-e2e server (edit
// SiteSettings there, read the public page there too) and restores the
// original prefill in finally.

const CHANNELS_HEADING = { en: 'Or reach me directly', ar: 'أو كلّمني مباشرة' }

test.describe('US3: alternative contact channels', () => {
  test('WhatsApp deep link carries the dashboard prefill and the copy button announces feedback', async ({
    page,
  }) => {
    await page.goto('/en/contact')

    const heading = page.getByRole('heading', { name: CHANNELS_HEADING.en })
    await expect(heading).toBeVisible()

    const whatsapp = page.getByRole('link', { name: 'WhatsApp' }).first()
    await expect(whatsapp).toHaveAttribute(
      'href',
      /^https:\/\/wa\.me\/\+?\d+\?text=.+/,
    )

    // The channels card's copy button (the footer carries its own too).
    const main = page.locator('main')
    const copy = main.getByRole('button', { name: 'Copy email address' })
    await copy.click()
    await expect(main.getByRole('button', { name: 'Copied!' })).toBeVisible({ timeout: 20_000 })
    await expect(main.getByRole('status').filter({ hasText: 'Copied!' })).toHaveCount(1)
  })

  test('renders the channels heading in Arabic with the same links', async ({ page }) => {
    test.skip(
      test.info().project.name !== 'ar-desktop',
      'the Arabic copy runs on the ar-desktop project',
    )
    await page.goto('/ar/contact')
    await expect(page.getByRole('heading', { name: CHANNELS_HEADING.ar })).toBeVisible()
    await expect(page.getByRole('link', { name: 'واتساب' }).first()).toBeVisible()
  })

  test('every channel stays usable with JavaScript disabled', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false })
    const page = await context.newPage()
    await page.goto('/en/contact')

    const whatsapp = page.getByRole('link', { name: 'WhatsApp' }).first()
    await expect(whatsapp).toBeVisible()
    await expect(whatsapp).toHaveAttribute('href', /^https:\/\/wa\.me\//)

    const mailto = page.locator('a[href^="mailto:"]:visible').first()
    await expect(mailto).toBeVisible()

    // The form's honest no-JS notice points at these channels.
    await expect(page.getByText('The form needs JavaScript', { exact: false })).toBeVisible()
    await context.close()
  })

  test('the Home contact band links to /contact instead of embedding the form', async ({
    page,
  }) => {
    await page.goto('/en')
    await expect(page.locator('#contact').getByRole('link', { name: 'Send a message' })).toHaveAttribute(
      'href',
      '/en/contact',
    )
    await expect(page.locator('main form')).toHaveCount(0)
  })

  test('a dashboard channel edit propagates to the public page within 60 seconds', async ({
    page,
  }) => {
    test.skip(
      test.info().project.name !== 'en-desktop',
      'the propagation scenario runs once, on en-desktop',
    )
    test.setTimeout(120_000)

    const publicOrigin = 'http://localhost:3101'
    let originalPrefill: { en: string; ar: string } | null = null

    try {
      await login(page, { origin: publicOrigin })
      await page.goto(`${publicOrigin}/admin/globals/site-settings`)

      const enField = page.locator('#field-contact__whatsappPrefill__en')
      await expect(enField).toBeVisible({ timeout: 30_000 })
      originalPrefill = {
        en: await enField.inputValue(),
        ar: await page.locator('#field-contact__whatsappPrefill__ar').inputValue(),
      }

      await enField.fill(`${originalPrefill.en} (edited-by-us3)`)
      await page.getByRole('button', { name: /Save|حفظ/i }).first().click()
      await expect(page.locator('.payload-toast-container, [data-toast]')).toBeVisible({
        timeout: 30_000,
      }).catch(() => {})

      // Public page on the same seeded server reflects the edit within 60 s
      // (revalidateTag fires on save; the ISR cache lives 60 s at most).
      await expect(async () => {
        const response = await page.request.get(`${publicOrigin}/en/contact`)
        const html = await response.text()
        expect(html).toContain('edited-by-us3')
      }).toPass({ timeout: 60_000 })
    } finally {
      if (originalPrefill) {
        await page.goto(`${publicOrigin}/admin/globals/site-settings`)
        const enField = page.locator('#field-contact__whatsappPrefill__en')
        await expect(enField).toBeVisible({ timeout: 30_000 })
        await enField.fill(originalPrefill.en)
        await page.getByRole('button', { name: /Save|حفظ/i }).first().click()
        await page.waitForTimeout(1_000)
      }
    }
  })
})
