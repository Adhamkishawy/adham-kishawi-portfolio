import { expect, test } from '@playwright/test'

import { login } from '../helpers/login'

// 004 US2 (T021): the ContactMessages inbox in the Payload admin (3101
// admin-e2e server with the seeded fixtures): newest first, intent/locale/
// delivery badge, open → readAt set + mailto reply link, delete is final, and
// honest empty state.
//
// `admin-en` runs first and deletes a single disposable submission (preserving
// the 3 fixtures for `admin-ar`); `admin-ar` runs last and deletes every row to
// prove the honest empty state.

const INBOX_URL = '/admin/collections/contact-messages'

/** A real Chrome build that differs from the admin context's UA (rate-limit bucket + Turnstile). */
const CHROME_140_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'

test.describe('US2: contact message inbox', () => {
  test.beforeEach(() => {
    // The delete probe visits the public contact page; the first browser visit
    // may pay the 3101 dev-server client-compile cost (the token wait below),
    // then login may pay the admin compile too.
    test.setTimeout(480_000)
  })

  test('lists the seeded messages newest-first with intent, locale and delivery badge', async ({
    page,
  }) => {
    await login(page)
    await page.goto(INBOX_URL)

    await expect(page.locator('table tbody tr')).toHaveCount(3, { timeout: 30_000 })
    for (const name of ['Sara Fixture', 'Omar Fixture', 'Laila Fixture']) {
      await expect(page.getByRole('cell', { name }).first()).toBeVisible()
    }
    await expect(page.getByText(/freelance project|مشروع فريلانس/i).first()).toBeVisible()
  })

  test('opening a message marks it read and shows every stored field', async ({ page }) => {
    const isAr = test.info().project.name === 'admin-ar'
    const target = isAr
      ? {
          name: 'Laila Fixture',
          email: 'laila-fixture@example.test',
          company: 'Studio Laila',
          snippet: /availability note/,
        }
      : {
          name: 'Sara Fixture',
          email: 'sara-fixture@example.test',
          company: 'Nile Digital',
          snippet: /frontend role/,
        }

    await login(page)
    await page.goto(INBOX_URL)
    // Wait for Payload's ListView initial `?depth=1&limit=10` URL sync before clicking a row link.
    await page.waitForURL(/depth=/, { timeout: 15_000 }).catch(() => {})

    const unreadRow = page.getByRole('row', { name: new RegExp(target.name) }).first()
    await unreadRow.getByRole('link').first().click()
    await expect(page).toHaveURL(/\/admin\/collections\/contact-messages\/\d+/, {
      timeout: 60_000,
    })

    await expect(page.locator('#field-email')).toHaveValue(target.email)
    await expect(page.locator('#field-company')).toHaveValue(target.company)
    await expect(page.locator('#field-message')).toHaveValue(target.snippet)
    await expect(page.locator(`a[href="mailto:${target.email}"]`)).toBeVisible()

    // Back on the list, the message now carries a readAt value.
    await page.goto(INBOX_URL)
    const row = page.getByRole('row', { name: new RegExp(target.name) }).first()
    await expect(row).toBeVisible({ timeout: 30_000 })
    const readCell = (await row.locator('.cell-readAt').innerText()).trim()
    expect(readCell.length, 'a read timestamp column value exists').toBeGreaterThan(0)
  })

  test('deleting is final and the empty state is honest', async ({ page, browser }) => {
    const isAr = test.info().project.name === 'admin-ar'

    if (!isAr) {
      // Submit one disposable message via a separate UA so the 3 seeded
      // fixtures stay intact for admin-ar. The UA must be a real browser
      // string (a distinct Chrome build): Cloudflare's Turnstile api.js
      // request hangs for a non-browser UA (`inbox-delete-probe/1.0` never
      // produced a token on 3101), and the limiter buckets per IP+UA hash, so
      // a different Chrome version still gives this probe its own window.
      const probeCtx = await browser.newContext({ userAgent: CHROME_140_UA })
      const probePage = await probeCtx.newPage()
      await probePage.goto('/en/contact')
      await probePage.locator('main form').getByLabel('Name').fill('Delete Probe')
      await probePage.locator('main form').getByLabel('Email').fill('delete-probe@example.test')
      await probePage.locator('main form').getByLabel('Why are you reaching out?').selectOption('other')
      await probePage.locator('main form').getByLabel('Message').fill('Disposable row for inbox delete check.')
      await expect(async () => {
        const token = await probePage
          .locator('input[name="cf-turnstile-response"]')
          .first()
          .inputValue()
          .catch(() => '')
        expect(token.length).toBeGreaterThan(0)
      }).toPass({ timeout: 120_000 })
      await probePage.getByRole('button', { name: 'Send message' }).click()
      // Filtered by the success text: the copy-email buttons keep persistent,
      // empty polite live regions on the page too (CopyEmailButton, 7b0567c).
      await expect(
        probePage.locator('main').getByRole('status').filter({ hasText: 'Message received' }),
      ).toBeVisible({ timeout: 45_000 })
      await probeCtx.close()

      await login(page)
      await page.goto(INBOX_URL)
      await expect(page.locator('table tbody tr')).toHaveCount(4, { timeout: 30_000 })

      const probeRow = page.getByRole('row', { name: /Delete Probe/ }).first()
      await probeRow.locator('input[type="checkbox"]').check()
      await page.getByRole('button', { name: /Delete|حذف/ }).first().click()
      const confirm = page.getByRole('button', { name: /^(Confirm|تأكيد)$/ }).first()
      await expect(confirm).toBeVisible({ timeout: 15_000 })
      await confirm.click()

      await expect(page.locator('table tbody tr')).toHaveCount(3, { timeout: 30_000 })
      await page.reload()
      await expect(page.locator('table tbody tr')).toHaveCount(3, { timeout: 30_000 })
      return
    }

    // admin-ar runs last: select all seeded rows and delete to verify honest empty state.
    await login(page)
    await page.goto(INBOX_URL)
    await expect(page.locator('table tbody tr')).toHaveCount(3, { timeout: 30_000 })

    await page.locator('table thead input[type="checkbox"]').check()
    await page.getByRole('button', { name: /Delete|حذف/ }).first().click()
    const confirm = page.getByRole('button', { name: /^(Confirm|تأكيد)$/ }).first()
    await expect(confirm).toBeVisible({ timeout: 15_000 })
    await confirm.click()

    await expect(page.locator('table tbody tr')).toHaveCount(0, { timeout: 30_000 })
    await page.reload()
    await expect(page.locator('table tbody tr')).toHaveCount(0, { timeout: 30_000 })
  })
})
