import { Secret, TOTP } from 'otpauth'
import { expect, type Locator, type Page } from '@playwright/test'

import { TOTP_PERIOD } from '../../../src/auth/totp'
import { E2E_OWNER_EMAIL, E2E_OWNER_PASSWORD, E2E_TOTP_SECRET_BASE32 } from '../admin/fixtures'

/**
 * The e2e login helper (T046): password step on /admin/login, TOTP second step
 * on /admin/two-factor. The code is generated with `otpauth` from the FIXED
 * secret in tests/e2e/admin/fixtures.ts — exactly what an authenticator app
 * paired with the seeded owner would show.
 *
 * Anti-replay (FR-016a): the server rejects any time step ≤ the last accepted
 * one, and several logins can happen inside one 30 s window, so every code is
 * generated for a step strictly newer than the last one this run spent. The
 * code is computed BEFORE navigating, so any wait for the next window happens
 * while the page moves between routes — never while the 2FA form sits idle
 * waiting for its keystroke. A failed verify retries with the next fresh step
 * and reports the endpoint's response status.
 */

const STEP_MS = TOTP_PERIOD * 1000
/** The newest step this worker has spent (module scope survives across tests). */
let lastUsedStep = 0

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** A code for a step never spent before in this run (see anti-replay above). */
async function freshTotpCode(): Promise<string> {
  const totp = new TOTP({ secret: Secret.fromBase32(E2E_TOTP_SECRET_BASE32) })
  const deadline = Date.now() + STEP_MS + 10_000
  for (;;) {
    const step = Math.floor(Date.now() / STEP_MS)
    if (step > lastUsedStep) {
      lastUsedStep = step
      return totp.generate({ timestamp: step * STEP_MS })
    }
    // Sleep past the boundary (+0.5 s buffer) so Node and the server agree the
    // new step has started.
    await sleep(Math.max(100, (step + 1) * STEP_MS + 500 - Date.now()))
    if (Date.now() > deadline) {
      throw new Error('timed out waiting for a fresh TOTP time step')
    }
  }
}

type LoginOptions = { email?: string; password?: string; origin?: string }

/** The password step, shared by all helpers: ends on /admin/two-factor. */
async function passwordStep(page: Page, opts: LoginOptions): Promise<void> {
  const base = opts.origin ?? ''
  await page.goto(`${base}/admin/login`)
  // Payload's login form: field ids are `field-<name>` (the input name is the
  // field path), the submit is the form's only button[type=submit].
  await expect(page.locator('#field-email')).toBeVisible()
  await page.locator('#field-email').fill(opts.email ?? E2E_OWNER_EMAIL)
  await page.locator('#field-password').fill(opts.password ?? E2E_OWNER_PASSWORD)
  await page.locator('form button[type="submit"]').click()
  // Payload lands on /admin; the TwoFactorGate then redirects to /admin/two-factor.
  // 180 s: the first sign-in of a run on the 3101 dev server pays the admin
  // route compile (30 s idle, >60 s under load), which a 60 s budget failed.
  await page.waitForURL(/\/admin\/two-factor/, { timeout: 180_000 })
}

/** Wait for the 2FA view to settle on the code form, and return its input. */
async function codeInput(page: Page): Promise<Locator> {
  const input = page.locator('#two-factor-verify')
  await expect(input).toBeVisible({ timeout: 15_000 })
  return input
}

/** Full sign-in with password + TOTP. Ends logged in on /admin. */
export async function login(page: Page, opts: LoginOptions = {}): Promise<void> {
  let code = await freshTotpCode()
  await passwordStep(page, opts)
  const input = await codeInput(page)
  let lastVerify = 'no verify response captured'
  for (let attempt = 1; attempt <= 3; attempt++) {
    const verifyResponse = page
      .waitForResponse('**/api/users/2fa/verify', { timeout: 20_000 })
      .catch(() => null)
    await input.fill(code)
    // A programmatic fill can be dropped by the controlled input after an idle
    // page — type it key-by-key when the value did not stick.
    if ((await input.inputValue()) !== code) {
      await input.fill('')
      await input.pressSequentially(code, { delay: 25 })
    }
    await page.locator('form:has(#two-factor-verify) button[type="submit"]').click()
    const response = await verifyResponse
    if (response?.ok()) {
      break
    }
    lastVerify = response
      ? `${response.status()} ${JSON.stringify(await response.text().catch(() => ''))}`.slice(0, 160)
      : 'no verify request fired'
    if (attempt === 3) {
      throw new Error(`2FA TOTP step failed after ${attempt} attempts (last: ${lastVerify})`)
    }
    // Retry with a strictly newer step (anti-replay window may have moved on).
    code = await freshTotpCode()
  }
  await expect(
    page,
    `TOTP verify did not reach the dashboard (last verify response: ${lastVerify})`,
  ).toHaveURL(/\/admin\/?$/, { timeout: 30_000 })
}

/**
 * Sign-in with password + one backup code (T056). Ends on the re-enrolment
 * prompt of /admin/two-factor: the session IS verified, but flagged because a
 * backup code was spent.
 */
export async function loginWithBackupCode(
  page: Page,
  code: string,
  opts: LoginOptions = {},
): Promise<void> {
  await passwordStep(page, opts)
  const input = await codeInput(page)
  // The toggle after the code form switches TOTP ↔ backup mode (src/components/
  // admin/TwoFactorView.tsx renders: form, then this link-styled button).
  await page
    .getByRole('button', { name: /Use a backup code instead|كود احتياطي بدل منه/ })
    .click()
  await expect(input).toBeVisible()
  await input.fill(code)
  await page.locator('form:has(#two-factor-verify) button[type="submit"]').click()
}
