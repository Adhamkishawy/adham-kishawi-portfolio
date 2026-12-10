import { execSync } from 'node:child_process'
import { expect, test } from '@playwright/test'

import { E2E_BACKUP_CODES, E2E_OWNER_EMAIL, E2E_OWNER_PASSWORD } from './fixtures'
import { login, loginWithBackupCode } from '../helpers/login'

/**
 * T051 (US3): the auth acceptance scenarios through the real admin UI on the
 * isolated 3101 server (fake owner from tests/e2e/admin/fixtures.ts). One
 * worker, serial order — the lockout test runs LAST, and afterAll restores the
 * owner through the payload run helper tests/e2e/admin/reset-owner.ts so the
 * admin-ar suite starts from pristine state on the same server.
 */
test.describe.configure({ mode: 'serial' })
test.setTimeout(180_000)

const RESET_COMMAND =
  'pnpm exec cross-env WRANGLER_PERSIST_PATH=.wrangler/e2e-state PAYLOAD_REMOTE_BINDINGS= PUBLIC_SITE_URL= REVALIDATE_SECRET= payload run tests/e2e/admin/reset-owner.ts'

test.afterAll(() => {
  // Best-effort: a failure here must not mask test results, and the next full
  // run reseeds anyway (reuseExistingServer: false on the admin server).
  try {
    execSync(RESET_COMMAND, { stdio: 'inherit', timeout: 180_000 })
  } catch (error) {
    console.error('owner reset failed — see above; state stays as-is', error)
  }
})

test('unauthenticated /admin shows the login screen and no data', async ({ page }) => {
  await page.goto('/admin')
  await expect(page).toHaveURL(/\/admin\/login/)
  await expect(page.locator('#field-email')).toBeVisible()
  await expect(page.locator('#field-password')).toBeVisible()
  // No dashboard data (the owner's identity) leaks to anonymous visitors.
  await expect(page.locator('body')).not.toContainText(E2E_OWNER_EMAIL)
})

test('/admin/create-first-user is unreachable and no sign-up link exists', async ({ page }) => {
  // A user already exists, so Payload bounces the first-user screen to login.
  await page.goto('/admin/create-first-user')
  await expect(page).toHaveURL(/\/admin\/login/)
  await expect(page.locator('#field-password')).toBeVisible()
  // And the login screen offers no way to create an account (FR-016).
  await expect(page.locator('a[href*="create-first-user"]')).toHaveCount(0)
})

test('REST endpoints reject anonymous requests', async ({ request }) => {
  for (const path of ['/api/users', '/api/auth-events', '/api/globals/site-settings']) {
    const response = await request.get(path)
    expect([401, 403], `GET ${path} without a session`).toContain(response.status())
  }
})

test('full login with a TOTP code generated in the test', async ({ page }) => {
  await login(page)
  await expect(page).toHaveURL(/\/admin\/?$/)
  // A real dashboard screen rendered, not just a redirect (sidebar + step nav).
  await expect(page.getByRole('navigation').first()).toBeVisible()
})

test('backup-code login verifies the session and prompts re-enrolment', async ({ page }) => {
  await loginWithBackupCode(page, E2E_BACKUP_CODES[0])
  // The view's re-enrolment state (T056): title, "set up again" action, skip link.
  await expect(page.locator('h1')).toContainText(/two-step sign-in again|من جديد/)
  await expect(page.getByRole('button', { name: /Set up again|ظبّطه من جديد/ })).toBeVisible()
  // NB: the Arabic skip link says "للوحة التحكم" (to the dashboard), so match
  // the bare "لوحة" rather than "اللوحة".
  await expect(page.getByRole('link', { name: /dashboard|لوحة/ })).toBeVisible()
})

test('forgot-password flow returns success and shows the check-your-email state', async ({
  page,
}) => {
  await page.goto('/admin/forgot')
  await page.locator('#field-email').fill(E2E_OWNER_EMAIL)
  const responsePromise = page.waitForResponse((r) =>
    new URL(r.url()).pathname.includes('/api/users/forgot-password'),
  )
  await page.locator('form button[type="submit"]').click()
  const response = await responsePromise
  // The e2e server has no RESEND_API_KEY, so Payload logs the email to the
  // server console instead of sending it (capturing the body is optional). The
  // endpoint itself must still answer 200 and the UI must show the success state.
  expect(response.status()).toBe(200)
  await expect(page.getByRole('heading')).toContainText(/Email Sent|ارسال البريد/)
})

test('switching the admin to Arabic gives dir=rtl and survives a fresh browser context', async ({
  page,
  browser,
}) => {
  await login(page)
  await page.goto('/admin/account')

  // preferredAdminLanguage is a React Select on the account view.
  await page.locator('#field-preferredAdminLanguage').click()
  await page.getByRole('option', { name: /^العربية$|^Arabic$/ }).click()
  const saved = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname.startsWith('/api/users/') && r.request().method() !== 'GET' && r.ok(),
  )
  await page.getByRole('button', { name: /^(Save|حفظ)$/ }).first().click()
  await saved

  // The Users afterChange hook (T059) sets the -lng cookie; a full load
  // re-renders the admin with dir=rtl (Payload renders the attribute uppercase).
  await page.goto('/admin')
  await expect(page.locator('html')).toHaveAttribute('dir', /rtl/i)

  // Fresh browser, no cookies: after logging in again the account language must
  // apply again (the afterLogin hook re-syncs the cookie from the account).
  const freshContext = await browser.newContext()
  const freshPage = await freshContext.newPage()
  await login(freshPage)
  await freshPage.goto('/admin')
  await expect(freshPage.locator('html')).toHaveAttribute('dir', /rtl/i)
  await freshContext.close()
})

test('5 wrong passwords lock the account and show the lock message', async ({ page }) => {
  await page.goto('/admin/login')
  const statuses: number[] = []
  const submit = async (password: string) => {
    await page.locator('#field-email').fill(E2E_OWNER_EMAIL)
    await page.locator('#field-password').fill(password)
    const responsePromise = page.waitForResponse((r) =>
      new URL(r.url()).pathname.endsWith('/api/users/login'),
    )
    await page.locator('form button[type="submit"]').click()
    const response = await responsePromise
    statuses.push(response.status())
    return response.status()
  }

  // FR-017: 5 consecutive wrong passwords reach the shared lock. Attempts
  // answer 401 until the one that trips the lock answers 423.
  for (let attempt = 1; attempt <= 5; attempt++) {
    const status = await submit(`definitely-wrong-${attempt}`)
    expect([401, 423], `attempt ${attempt} (so far: ${statuses.join(', ')})`).toContain(status)
  }

  // The lock now holds (FR-017): even the CORRECT password is refused — and the
  // login form surfaces the bilingual lock message. NB: Payload's REST layer
  // answers a locked login with 401 (not 423; only the custom 2FA endpoints
  // return 423), so the refused-status + message is the observable contract.
  const status = await submit(E2E_OWNER_PASSWORD)
  expect(
    [401, 423],
    `correct password after 5 failures (statuses: ${statuses.join(', ')})`,
  ).toContain(status)
  await expect(page.locator('body')).toContainText(/locked|قفل/)
  // afterAll (above) resets the lock for the next suite.
})
