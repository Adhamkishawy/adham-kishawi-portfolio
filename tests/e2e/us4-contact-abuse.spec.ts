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
  await page.waitForURL(/\/admin\/two-factor/, { timeout: 60_000 })
  const input = page.locator('#two-factor-verify')
  await expect(input).toBeVisible({ timeout: 15_000 })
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
  await page.getByLabel('Name').fill(VALID.name)
  await page.getByLabel('Email').fill(VALID.email)
  await page.getByLabel('Why are you reaching out?').selectOption('other')
  await page.getByLabel('Message').fill(VALID.message)
  if (opts.fillHoneypot) {
    await page.locator('#contact-website').fill('http://spam.example')
  }
  await expect(async () => {
    const token = await page
      .locator('input[name="cf-turnstile-response"]')
      .first()
      .inputValue()
      .catch(() => '')
    expect(token.length).toBeGreaterThan(0)
  }).toPass({ timeout: 45_000 })
  if (opts.clearToken) {
    await page.evaluate(() => {
      const input = document.querySelector<HTMLInputElement>('input[name="cf-turnstile-response"]')
      if (input) input.value = ''
    })
  }
  await page.getByRole('button', { name: 'Send message' }).click()
}

async function inboxRowCount(page: import('@playwright/test').Page): Promise<number> {
  await page.goto(INBOX_URL)
  await page.waitForSelector('table tbody', { timeout: 30_000 })
  return page.locator('table tbody tr').count()
}

test.describe('US4: abuse protection', () => {
  test('a filled honeypot is silently discarded — nothing reaches the inbox', async ({ page }) => {
    test.skip(test.info().project.name !== 'en-desktop', 'the storage scenario runs once, on en-desktop')

    await fillAndSubmit(page, SEEDED_ORIGIN, { fillHoneypot: true })
    // Silent-ok: the bot sees the same success state a human would.
    await expect(page.locator('main').getByRole('status')).toBeVisible({ timeout: 30_000 })

    await loginOnSeededOrigin(page)
    // The seeded fixtures are exactly 3; the honeypot message is NOT there.
    expect(await inboxRowCount(page)).toBe(3)
  })

  test('a missing token is rejected, stores nothing, and keeps the typed input', async ({ page }) => {
    test.skip(test.info().project.name !== 'en-desktop', 'the storage scenario runs once, on en-desktop')

    await fillAndSubmit(page, SEEDED_ORIGIN, { clearToken: true })
    await expect(page.locator('main form').getByRole('alert')).toContainText('Verification expired')
    await expect(page.getByLabel('Message')).toHaveValue(VALID.message)

    await loginOnSeededOrigin(page)
    expect(await inboxRowCount(page)).toBe(3)
  })

  test('the 7th submission within the hour is rate-limited with the retry time', async ({ page }) => {
    test.skip(test.info().project.name !== 'en-desktop', 'the storage scenario runs once, on en-desktop')

    // 6 accepted submissions fill the window (fixtures untouched: 3 stay).
    for (let i = 0; i < 6; i++) {
      await fillAndSubmit(page, SEEDED_ORIGIN)
      await expect(page.locator('main').getByRole('status')).toBeVisible({ timeout: 30_000 })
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
  })
})
