import { expect, test, type Page } from '@playwright/test'

import { login } from '../helpers/login'

/**
 * T040 (US2): acceptance scenarios 1–5 through the admin UI on the isolated
 * 3101 server. Every changed value is unique per run, and every public check
 * polls — a save revalidates the `site-settings` tag, and the acceptance window
 * is "visible within 60 s".
 */
test.setTimeout(180_000)

/** A unique suffix so a stale cache can never satisfy an assertion by accident. */
const unique = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

/** The Owner fields sit in a collapsible that is open by default — wait for them. */
async function ownerRoleInputs(page: Page) {
  const en = page.locator('#field-ownerRole__en')
  try {
    // Auto-waits for the (slow first-dev-compile) page load.
    await expect(en).toBeVisible({ timeout: 30_000 })
  } catch {
    // Fallback: the collapsed state — its toggle is the "Toggle block" button.
    await page.locator('button.collapsible__toggle').first().click()
    await expect(en).toBeVisible()
  }
  return { en, ar: page.locator('#field-ownerRole__ar') }
}

/** Click Save (the only Save/حفظ button on a global edit view). */
async function clickSave(page: Page) {
  await page.getByRole('button', { name: /^(Save|حفظ)$/ }).first().click()
}

/** Click Save and wait for the successful global update response. */
async function saveGlobal(page: Page) {
  const saved = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === '/api/globals/site-settings' &&
      r.request().method() !== 'GET' &&
      r.ok(),
    { timeout: 60_000 },
  )
  await clickSave(page)
  await saved
}

/** Pick an option in a Payload React Select field (options render in a portal). */
async function chooseOption(page: Page, fieldSelector: string, name: RegExp) {
  await page.locator(`${fieldSelector} .rs__control`).click()
  await page.getByRole('option', { name }).click()
}

test('a role change in both languages shows on /en and /ar within 60 s', async ({ page }) => {
  const suffix = unique()
  const roleEn = `E2E role EN ${suffix}`
  const roleAr = `مطوّر اختبارات ${suffix}`

  await login(page)
  await page.goto('/admin/globals/site-settings')
  const { en, ar } = await ownerRoleInputs(page)
  await en.fill(roleEn)
  await ar.fill(roleAr)
  await saveGlobal(page)

  await expect(async () => {
    // The hero now leads with the headline and his name; the role lives in
    // the page title (and on /resume), so that is where the change must land.
    await page.goto('/en')
    await expect(page).toHaveTitle(new RegExp(roleEn))
  }).toPass({ timeout: 60_000 })

  await expect(async () => {
    await page.goto('/ar')
    await expect(page).toHaveTitle(new RegExp(roleAr))
  }).toPass({ timeout: 60_000 })
})

test('saving with the Arabic role missing is blocked and the error names Arabic', async ({
  page,
}) => {
  await login(page)
  await page.goto('/admin/globals/site-settings')
  const { en, ar } = await ownerRoleInputs(page)
  // What is actually stored right now — compared again after the blocked save.
  const storedBefore = await en.inputValue()
  await en.fill(`E2E blocked ${unique()}`)
  await ar.fill('')
  await clickSave(page)

  // FR-011: the save is blocked and the error names the missing language
  // (Payload renders the field error next to the field, never inside the input;
  // the validator message is bilingual — src/fields/bilingualText.ts).
  await expect(page.getByText(/Add the Arabic text too|اكتب النص العربي/)).toBeVisible({
    timeout: 10_000,
  })

  // And nothing was persisted: a fresh load still shows the previously stored
  // EN role, not the blocked value.
  await page.goto('/admin/globals/site-settings')
  const { en: enAfter } = await ownerRoleInputs(page)
  await expect(enAfter).toHaveValue(storedBefore)
})

test('clearing the Facebook link removes it from the footer', async ({ page }) => {
  // The seed has a Facebook link; the footer shows it before the change.
  await expect(async () => {
    await page.goto('/en')
    await expect(page.locator('footer a[href*="facebook"]')).toHaveCount(1)
  }).toPass({ timeout: 60_000 })

  await login(page)
  await page.goto('/admin/globals/site-settings')
  await page.locator('#field-social__facebook').fill('')
  await saveGlobal(page)

  await expect(async () => {
    await page.goto('/en')
    await expect(page.locator('footer a[href*="facebook"]')).toHaveCount(0)
  }).toPass({ timeout: 60_000 })
})

test('the availability status is stored', async ({ page }) => {
  await login(page)
  await page.goto('/admin/globals/site-settings')
  await chooseOption(page, '#field-availability__status', /^Not available$|غير متاح/)
  await saveGlobal(page)

  // Stored: a fresh load of the edit view shows the saved label.
  await page.goto('/admin/globals/site-settings')
  await expect(page.locator('#field-availability__status .rs__single-value')).toHaveText(
    /^Not available$|غير متاح/,
  )

  // And the public page renders the localized availability line.
  await expect(async () => {
    await page.goto('/en')
    await expect(page.locator('main')).toContainText('Not taking new work right now')
  }).toPass({ timeout: 60_000 })
})

test('changing the active season changes data-season on the public pages', async ({ page }) => {
  await login(page)
  await page.goto('/admin/globals/site-settings')
  await chooseOption(page, '#field-activeSeason', /^Summer$|^صيف$/)
  await saveGlobal(page)

  await expect(async () => {
    await page.goto('/en')
    await expect(page.locator('html')).toHaveAttribute('data-season', 'summer')
  }).toPass({ timeout: 60_000 })
})
