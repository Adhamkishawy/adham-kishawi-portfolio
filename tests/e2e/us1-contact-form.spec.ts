import { expect, test } from '@playwright/test'

// 004 US1 (T014, test-first): the contact-form flow on /contact against the
// public dev server (3100), which boots with Cloudflare's official
// always-pass Turnstile test key (playwright.config.ts webServer env). The
// challenge-failure path simulates a missing/expired token by clearing the
// widget's hidden response — the server rejects exactly that (contracts/
// contact-form.md §4 step 2) while the island preserves every typed value.
//
// The same spec also runs against the deployed preview (`E2E_BASE_URL`), where
// the widget is the REAL managed challenge: solving it takes 15–40 s and needs
// a headed browser without the automation flag (playwright.config.ts), so the
// token budget below is sized for that. That run is what caught the controlled
// `<select>` losing its value after the automatic React form reset (fixed in
// ContactForm's post-action re-sync) — the intent assertion below guards it.

const isArabicProject = () => test.info().project.name === 'ar-desktop'
const locale = () => (isArabicProject() ? 'ar' : 'en')

/** The success panel's headline (messages/*.json contact.states.success). */
const successText = () =>
  locale() === 'ar' ? 'وصلت رسالتك — شكرًا لك!' : 'Message received — thank you!'

const VALID = {
  name: 'Sara Recruiter',
  email: 'sara@example.com',
  company: 'Nile Digital',
  message: 'We have a frontend role that fits your profile — are you open to a chat?',
}

async function fillValidForm(page: import('@playwright/test').Page) {
  const l = locale()
  await page.locator('main form').getByLabel(l === 'ar' ? 'الاسم' : 'Name').fill(VALID.name)
  await page.locator('main form').getByLabel(l === 'ar' ? 'البريد الإلكتروني' : 'Email').fill(VALID.email)
  await page
    .getByLabel(l === 'ar' ? 'الشركة أو الجهة (اختياري)' : 'Company or team (optional)')
    .fill(VALID.company)
  await page
    .getByLabel(l === 'ar' ? 'سبب التواصل' : 'Why are you reaching out?')
    .selectOption('hiring')
  await page.locator('main form').getByLabel(l === 'ar' ? 'الرسالة' : 'Message').fill(VALID.message)
}

/** The widget writes its token into its own hidden input inside the form. */
async function waitForTurnstileToken(page: import('@playwright/test').Page) {
  await expect(async () => {
    // Production Turnstile only runs the managed challenge while the widget is
    // in view; the always-pass test key materializes a token regardless. Scroll
    // the widget into view first so the same helper works on the preview.
    await page
      .locator('input[name="cf-turnstile-response"]')
      .first()
      .evaluate((el) => el.parentElement?.scrollIntoView({ block: 'center' }))
      .catch(() => {})
    const token = await page
      .locator('input[name="cf-turnstile-response"]')
      .first()
      .inputValue()
      .catch(() => '')
    expect(token.length, 'turnstile token materialized').toBeGreaterThan(0)
  }).toPass({ timeout: 90_000 })
}

test.describe('US1: contact form — happy path, validation, counters & prefill', () => {
  // First-hit costs: the route AND the server-action module compile on the
  // dev server during the first submit — observed 90 s cold under a loaded
  // machine (POST completes exactly as the wait expires), so budget 150 s.
  test.setTimeout(240_000)

  test('submits successfully and shows the response-time promise', async ({ page }) => {
    await page.goto(`/${locale()}/contact`)
    // With JS on, the honest no-JS notice must be hidden pre-paint (T019).
    await expect(page.getByText('The form needs JavaScript', { exact: false })).toBeHidden()
    await fillValidForm(page)
    await waitForTurnstileToken(page)
    await page.getByRole('button', { name: locale() === 'ar' ? 'أرسل الرسالة' : 'Send message' }).click()

    // The success panel replaces the form. Filter by its text: the page also
    // carries the copy-email buttons' persistent (empty until copied) polite
    // live regions (CopyEmailButton, 7b0567c), so a bare getByRole('status')
    // is ambiguous by design.
    const status = page.locator('main').getByRole('status').filter({ hasText: successText() })
    await expect(status).toBeVisible({ timeout: 150_000 })
    // The promise comes from SiteSettings (seeded: 24 hours / ٢٤ ساعة).
    await expect(status).toContainText(locale() === 'ar' ? '٢٤' : '24')
    // Terminal state: the submit button is gone (no resubmission).
    await expect(page.getByRole('button', { name: /Send message|أرسل الرسالة/ })).toHaveCount(0)
  })

  test('per-field bilingual errors appear and typed input survives', async ({ page }) => {
    await page.goto(`/${locale()}/contact`)
    // Like a real visitor: the challenge is ready before the first submit —
    // otherwise the pipeline (correctly) answers VERIFICATION_FAILED first.
    await waitForTurnstileToken(page)
    await page.getByRole('button', { name: locale() === 'ar' ? 'أرسل الرسالة' : 'Send message' }).click()

    const l = locale()
    const alert = page.locator('main form').getByRole('alert')
    await expect(alert.first()).toBeVisible({ timeout: 45_000 })
    await expect(alert.filter({ hasText: l === 'ar' ? 'اكتب اسمك' : 'Enter your name' })).toBeVisible()
    await expect(
      alert.filter({ hasText: l === 'ar' ? 'بريدًا إلكترونيًا صحيحًا' : 'valid email' }),
    ).toBeVisible()
    await expect(
      alert.filter({ hasText: l === 'ar' ? 'اختر سبب التواصل' : 'Choose why' }),
    ).toBeVisible()
    await expect(alert.filter({ hasText: l === 'ar' ? 'اكتب رسالتك' : 'Write your message' })).toBeVisible()

    // Fix one field at a time — the other values were never lost.
    await page.locator('main form').getByLabel(l === 'ar' ? 'الاسم' : 'Name').fill(VALID.name)
    await page.locator('main form').getByLabel(l === 'ar' ? 'البريد الإلكتروني' : 'Email').fill('fixed@example.com')
    await page
      .getByLabel(l === 'ar' ? 'سبب التواصل' : 'Why are you reaching out?')
      .selectOption('other')
    await page.locator('main form').getByLabel(l === 'ar' ? 'الرسالة' : 'Message').fill('Now a valid message.')
    await page.locator('main form').getByLabel(l === 'ar' ? 'الاسم' : 'Name').fill('') // still one error left
    await waitForTurnstileToken(page)
    // The page scrolls to the first error; on a slow machine a click sent
    // before it has painted there can land beside the button. Press again.
    await expect(async () => {
      await page.getByRole('button', { name: l === 'ar' ? 'أرسل الرسالة' : 'Send message' }).click()
      await expect(alert.filter({ hasText: l === 'ar' ? 'اكتب اسمك' : 'Enter your name' })).toBeVisible({ timeout: 15_000 })
    }).toPass({ timeout: 60_000 })
    await expect(page.locator('main form').getByLabel(l === 'ar' ? 'الرسالة' : 'Message')).toHaveValue('Now a valid message.')
  })

  test('the character counters appear from 80% of each field limit', async ({ page }) => {
    await page.goto('/en/contact')

    // Message: 2000 limit -> counter from 1600.
    const message = page.locator('main form').getByLabel('Message')
    await message.fill('short')
    await expect(page.getByText(/\d+ \/ 2000/)).toHaveCount(0)

    await message.fill('m'.repeat(1650))
    await expect(page.getByText('1650 / 2000')).toBeVisible({ timeout: 20_000 })

    // Name and company: 100 each -> counters from 80 (T014 live counters).
    await expect(page.locator('#contact-counter-name')).toHaveCount(0)
    await page.locator('main form').getByLabel('Name').fill('n'.repeat(84))
    await expect(page.locator('#contact-counter-name')).toHaveText('84 / 100')

    await expect(page.locator('#contact-counter-company')).toHaveCount(0)
    await page.locator('main form').getByLabel('Company or team (optional)').fill('c'.repeat(92))
    await expect(page.locator('#contact-counter-company')).toHaveText('92 / 100')
  })

  test('a missing challenge token is rejected with input preserved, then recovers', async ({
    page,
  }) => {
    await page.goto(`/${locale()}/contact`)
    await fillValidForm(page)
    await waitForTurnstileToken(page)
    // Simulate an expired/missing token: the server must reject it while the
    // island keeps everything typed and offers a clean retry.
    await page.evaluate(() => {
      const input = document.querySelector<HTMLInputElement>('input[name="cf-turnstile-response"]')
      if (input) input.value = ''
    })
    await page.getByRole('button', { name: locale() === 'ar' ? 'أرسل الرسالة' : 'Send message' }).click()

    const l = locale()
    await expect(
      page.locator('main form').getByRole('alert'),
      `verification alert (${l})`,
    ).toContainText(l === 'ar' ? 'انتهت صلاحية التحقق' : 'Verification expired', { timeout: 45_000 })
    await expect(page.locator('main form').getByLabel(l === 'ar' ? 'الاسم' : 'Name')).toHaveValue(VALID.name)
    await expect(page.locator('main form').getByLabel(l === 'ar' ? 'الرسالة' : 'Message')).toHaveValue(VALID.message)
    // The <select> has no React value tracker: without the island's
    // post-action re-sync it silently loses its selection and the retry posts
    // an empty intent (found on the deployed preview, 2026-12-14).
    await expect(
      page.locator('main form').getByLabel(l === 'ar' ? 'سبب التواصل' : 'Why are you reaching out?'),
    ).toHaveValue('hiring')

    // Retry after the widget refreshes its token: full success.
    await waitForTurnstileToken(page)
    await page.getByRole('button', { name: l === 'ar' ? 'أرسل الرسالة' : 'Send message' }).click()
    await expect(
      page.locator('main').getByRole('status').filter({ hasText: successText() }),
    ).toBeVisible({ timeout: 150_000 })
  })

  test('URL prefill fills the message and intent, truncated to the limit', async ({ page }) => {
    await page.goto(
      `/en/contact?intent=hiring&message=${encodeURIComponent('I have a question about '.repeat(140))}`,
    )
    await expect(page.locator('main form').getByLabel('Why are you reaching out?')).toHaveValue('hiring')
    const message = page.locator('main form').getByLabel('Message')
    await expect(message).toHaveValue('I have a question about '.repeat(140).slice(0, 2000).trimEnd())
  })
})
