import { expect, test, type Page } from '@playwright/test'

import { login } from '../helpers/login'

/**
 * T029 (US3): the dashboard season & ambient-effects controls drive the public
 * site end-to-end. Switches `SiteSettings.activeSeason` and
 * `SiteSettings.ambientEffects` (`subtle` → `off` → `normal`) through the
 * Payload admin UI on the isolated 3101 server, asserts the public `<html
 * data-season>`, the hero seasonal scene, `[data-ambient-canvas]` and the
 * visitor toggle within the 60 s acceptance window, and restores the seeded
 * `winter` + `subtle` fixture in `finally`.
 *
 * Option regexes are bilingual: the admin-ar project renders the same Payload
 * selects with Arabic labels.
 */
test.setTimeout(180_000)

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

/** Switch both seasonal controls and save (one revalidation per save). */
async function saveSeasonalControls(
  page: Page,
  season: RegExp,
  ambientEffects: RegExp,
): Promise<void> {
  await page.goto('/admin/globals/site-settings')
  await chooseOption(page, '#field-activeSeason', season)
  await chooseOption(page, '#field-ambientEffects', ambientEffects)
  await saveGlobal(page)
}

test('season + ambient edits reach the public site within 60 s and the fixture is restored', async ({
  page,
}) => {
  await login(page)

  // Only restore in finally once an edit actually succeeded (a failed login
  // must not turn the cleanup into a second, noisier failure).
  let fixtureTouched = false

  try {
    // 1) spring + off: the season flips, the canvas AND the pause control are gone.
    await saveSeasonalControls(page, /^Spring$|^ربيع$/, /^Off$|^متوقف$/)
    fixtureTouched = true

    await expect(async () => {
      await page.goto('/en')
      await expect(page.locator('html')).toHaveAttribute('data-season', 'spring')
    }).toPass({ timeout: 60_000 })

    await expect(page.locator('[data-perch="hero-stage"]')).toBeVisible()
    await expect(page.locator('[data-ambient-canvas]')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Ambient motion' })).toHaveCount(0)

    // 2) normal: the idle-deferred canvas comes back with the new density, and
    //    the visitor pause control reappears next to the lamp.
    await saveSeasonalControls(page, /^Spring$|^ربيع$/, /^Normal$|^عادي$/)

    await expect(async () => {
      await page.goto('/en')
      await expect(page.locator('html')).toHaveAttribute('data-season', 'spring')
    }).toPass({ timeout: 60_000 })

    // The canvas mounts after the idle window (requestIdleCallback, ~3 s cap).
    const canvas = page.locator('[data-ambient-canvas]')
    await expect(canvas).toBeAttached({ timeout: 20_000 })
    await expect(canvas).toHaveAttribute('data-density', 'normal')
    await expect(canvas).toHaveAttribute('data-season', 'spring')

    const toggle = page.getByRole('button', { name: 'Ambient motion' })
    await expect(toggle).toBeVisible()
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  } finally {
    if (!fixtureTouched) return

    // Restore the seeded fixture (content/seed/site-settings.json): winter + subtle.
    await saveSeasonalControls(page, /^Winter$|^شتا$/, /^Subtle$|^خفيف$/)
    await expect(async () => {
      await page.goto('/en')
      await expect(page.locator('html')).toHaveAttribute('data-season', 'winter')
    }).toPass({ timeout: 60_000 })
  }
})
