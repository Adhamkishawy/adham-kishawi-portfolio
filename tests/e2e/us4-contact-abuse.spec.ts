import { Secret, TOTP } from 'otpauth'
import { expect, test } from '@playwright/test'

import { TOTP_PERIOD } from '../../src/auth/totp'
import { E2E_OWNER_EMAIL, E2E_OWNER_PASSWORD, E2E_TOTP_SECRET_BASE32 } from './admin/fixtures'

// 004 US4 (T027, test-first, SC-004): scripted abuse stores nothing and sends
// nothing — honeypot silently discarded, missing token rejected with a clean
// retry, the 7th submission within the hour rate-limited with the localized
// retry time. The storage assertions run against the seeded 3101 origin
// (same D1 as its admin) with an inline 2FA login, because the rate-limit
// rows and the inbox only prove themselves where they can be counted.

const SEEDED_ORIGIN = 'http://localhost:3101'
const INBOX_URL = `${SEEDED_ORIGIN}/admin/collections/contact-messages`

const VALID = {
  name: 'Bot Sender',
  email: 'bot@example.com',
  company: '',
  message: 'Automated abuse probe message.',
}

let lastUsedStep = 0

async function freshTotpCode(): Promise<string> {
  const totp = new TOTP({ secret: Secret.fromBase32(E2E_TOTP_SECRET_BASE32) })
  const stepMs = TOTP_PERIOD * 1000
  for (;;) {
    const step = Math.floor(Date.now() / stepMs)
    if (step > lastUsedStep) {
      lastUsedStep = step
      return totp.generate({ timestamp: step * stepMs })
    }
    await new Promise((resolve) => setTimeout(resolve, Math.max(100, (step + 1) * stepMs + 500 - Date.now())))
  }
}

/** Minimal absolute-origin 2FA login (helpers/login is baseURL-relative). */
async function loginOnSeededOrigin(page: import('@playwright/test').Page) {
  await page.goto(`${SEEDED_ORIGIN}/admin/login`)
  await expect(page.locator('#field-email')).toBeVisible({ timeout: 30_000 })
  await page.locator('#field-email').fill(E2E_OWNER_EMAIL)
  await page.locator('#field-password').fill(E2E_OWNER_PASSWORD)
  await page.locator('form button[type="submit"]').click()
  // 180 s: on the 3101 dev server the first /api/users/login of a run compiles
  // the admin route under whatever load the machine has (observed 30 s idle,
  // >60 s while loaded), so a 60 s budget flakes without a logic failure.
  await page.waitForURL(/\/admin\/two-factor/, { timeout: 180_000 })
  const input = page.locator('#two-factor-verify')
  await expect(input).toBeVisible({ timeout: 60_000 })
  const code = await freshTotpCode()
  await input.fill(code)
  await page.locator('form:has(#two-factor-verify) button[type="submit"]').click()
  await page.waitForURL(/\/admin\/?$/, { timeout: 30_000 })
}

async function fillAndSubmit(
  page: import('@playwright/test').Page,
  origin: string,
  opts: { fillHoneypot?: boolean; clearToken?: boolean } = {},
) {
  await page.goto(`${origin}/en/contact`)
  // Wait for Turnstile to mount & mint a token first so React hydration is
  // guaranteed complete before controlled fields (especially <select>) update.
  // 120 s, not 45: the 3101 dev server compiles the contact island's client
  // chunks on the first *browser* visit (an HTTP warm-up only compiles SSR),
  // which was observed to outlast a 45 s budget on this shared machine. The
  // compiled preview has no such cost.
  await expect(async () => {
    const token = await page
      .locator('input[name="cf-turnstile-response"]')
      .first()
      .inputValue()
      .catch(() => '')
    expect(token.length).toBeGreaterThan(0)
  }).toPass({ timeout: 120_000 })
  await page.locator('main form').getByLabel('Name').fill(VALID.name)
  await page.locator('main form').getByLabel('Email').fill(VALID.email)
  await page.locator('main form').getByLabel('Why are you reaching out?').selectOption('other')
  await page.locator('main form').getByLabel('Message').fill(VALID.message)
  if (opts.fillHoneypot) {
    await page.locator('#contact-website').fill('http://spam.example')
  }
  if (opts.clearToken) {
    await page.evaluate(() => {
      const input = document.querySelector<HTMLInputElement>('input[name="cf-turnstile-response"]')
      if (input) input.value = ''
    })
  }
  await page.getByRole('button', { name: 'Send message' }).click()
}

/**
 * The success panel that replaces the form. Filtered by its text: the page
 * also carries the copy-email buttons' persistent, empty polite live regions
 * (CopyEmailButton, 7b0567c), so a bare getByRole('status') is ambiguous.
 */
function successStatus(page: import('@playwright/test').Page) {
  return page.locator('main').getByRole('status').filter({ hasText: 'Message received' })
}

async function inboxRowCount(page: import('@playwright/test').Page): Promise<number> {
  await page.goto(INBOX_URL)
  await page.waitForSelector('table tbody', { timeout: 30_000 })
  return page.locator('table tbody tr').count()
}

test.describe('US4: abuse protection', () => {
  test.beforeEach(() => {
    // The rate-limit scenario submits 7 times; the first visit may still pay
    // the 3101 dev-server client-compile cost (see fillAndSubmit) and the first
    // sign-in pays the admin compile.
    test.setTimeout(480_000)
  })
  test('a filled honeypot is silently discarded — nothing reaches the inbox', async ({
    browser,
  }) => {
    test.skip(test.info().project.name !== 'en-desktop', 'the storage scenario runs once, on en-desktop')

    // Separate UA so the honeypot check's rate-limit touch does not eat one of
    // the 6 slots tested by the rate-limit scenario below.
    const context = await browser.newContext({ userAgent: 'honeypot-probe-ua/1.0' })
    const page = await context.newPage()
    try {
      await fillAndSubmit(page, SEEDED_ORIGIN, { fillHoneypot: true })
      // Silent-ok: the bot sees the same success state a human would.
      await expect(successStatus(page)).toBeVisible({ timeout: 30_000 })

      await loginOnSeededOrigin(page)
      // The seeded fixtures are exactly 3; the honeypot message is NOT there.
      expect(await inboxRowCount(page)).toBe(3)
    } finally {
      await context.close()
    }
  })

  test('a missing token is rejected, stores nothing, and keeps the typed input', async ({ page }) => {
    test.skip(test.info().project.name !== 'en-desktop', 'the storage scenario runs once, on en-desktop')

    await fillAndSubmit(page, SEEDED_ORIGIN, { clearToken: true })
    await expect(page.locator('main form').getByRole('alert')).toContainText('Verification expired')
    await expect(page.locator('main form').getByLabel('Message')).toHaveValue(VALID.message)

    await loginOnSeededOrigin(page)
    expect(await inboxRowCount(page)).toBe(3)
  })

  test('the 7th submission within the hour is rate-limited with the retry time', async ({ page }) => {
    test.skip(test.info().project.name !== 'en-desktop', 'the storage scenario runs once, on en-desktop')

    try {
      // 6 accepted submissions fill the window (fixtures untouched: 3 stay).
      for (let i = 0; i < 6; i++) {
        await fillAndSubmit(page, SEEDED_ORIGIN)
        await expect(successStatus(page)).toBeVisible({ timeout: 30_000 })
      }
      // The 7th gets the localized rate-limit state with the retry time.
      await fillAndSubmit(page, SEEDED_ORIGIN)
      await expect(page.locator('main form').getByRole('alert')).toContainText('Too many messages', {
        timeout: 30_000,
      })
      await expect(page.locator('main form').getByRole('alert')).toContainText(/\d{1,2}:\d{2}/)

      await loginOnSeededOrigin(page)
      // Exactly the 6 accepted submissions were stored — the 7th was not.
      expect(await inboxRowCount(page)).toBe(3 + 6)
    } finally {
      // Clean up the 6 probe rows so sibling admin suites still start with 3 fixtures.
      await loginOnSeededOrigin(page).catch(() => {})
      await page.evaluate(async (origin: string) => {
        const res = await fetch(`${origin}/api/contact-messages?where[name][equals]=Bot%20Sender&limit=50`)
        if (!res.ok) return
        const data = (await res.json()) as { docs?: Array<{ id: number }> }
        for (const doc of data.docs ?? []) {
          await fetch(`${origin}/api/contact-messages/${doc.id}`, { method: 'DELETE' })
        }
      }, SEEDED_ORIGIN).catch(() => {})
    }
  })
})
