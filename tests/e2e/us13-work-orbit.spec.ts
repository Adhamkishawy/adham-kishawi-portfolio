import { expect, test, type Page } from '@playwright/test'

import { seedStoredAppearance } from './helpers/appearance'
import { formatViolations, scanSeriousViolations } from './helpers/axe'

// The ring of projects around Adham on the Work page (specs/011-work-orbit).
// It needs at least three published projects, which the seeded e2e server
// (3101) has; the page itself decides how many are on the ring.
const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3101'
test.use({ baseURL: BASE_URL })
test.beforeEach(() => {
  test.skip(test.info().project.name !== 'en-desktop', 'self-contained contexts; runs once')
  test.slow()
})

const front = (page: Page) => page.locator('.orbit-title')
const cards = (page: Page) => page.locator('[data-orbit-card]')

for (const locale of ['en', 'ar'] as const) {
  test(`${locale}: buttons, keyboard and dragging always rest on one project`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(String(error)))
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(`/${locale}/work`, { waitUntil: 'load', timeout: 90_000 })
    const count = await cards(page).count()
    expect(count).toBeGreaterThanOrEqual(3)
    expect(count).toBeLessThanOrEqual(5)

    const first = (await front(page).textContent())!
    const next = page.getByRole('button', { name: locale === 'ar' ? 'المشروع اللي بعده' : 'Next project' })
    await expect(async () => {
      await next.click()
      expect(await front(page).textContent()).not.toBe(first)
    }).toPass({ timeout: 20_000 })
    await expect(page.locator('[data-orbit-card][data-front]')).toHaveCount(1)

    // Tab to a project brings it to the front.
    const link = cards(page).nth(0).locator('a')
    await link.focus()
    await expect(front(page)).toHaveText(first)

    // Dragging turns the ring and never opens a project.
    const box = (await page.locator('.orbit-stage').boundingBox())!
    const y = box.y + box.height * 0.72
    await page.mouse.move(box.x + box.width / 2, y)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2 + box.width * 0.4, y, { steps: 8 })
    await page.mouse.up()
    await expect(front(page)).not.toHaveText(first)
    await expect(page).toHaveURL(new RegExp(`/${locale}/work$`))

    // The project in front opens its case study.
    const title = (await front(page).textContent())!
    await front(page).click()
    await expect(page.getByRole('heading', { level: 1 })).toContainText(title.slice(0, 12), { timeout: 60_000 })
    expect(errors).toEqual([])
  })
}

test('it turns by itself, stands still under the mouse, and stops with ambient motion', async ({ page }) => {
  await page.goto('/en/work', { waitUntil: 'load', timeout: 90_000 })
  const place = () => cards(page).evaluateAll((all) => all.map((card) => getComputedStyle(card).getPropertyValue('--ox')).join())
  const moved = async (ms: number) => {
    const before = await place()
    await page.waitForTimeout(ms)
    return (await place()) !== before
  }
  await expect.poll(() => moved(400), { timeout: 30_000 }).toBe(true)
  const name = await front(page).textContent()
  await expect.poll(() => front(page).textContent(), { timeout: 20_000 }).not.toBe(name)

  await front(page).hover()
  await expect.poll(() => moved(400), { timeout: 10_000 }).toBe(false)
  await page.mouse.move(5, 5)
  await expect.poll(() => moved(400), { timeout: 10_000 }).toBe(true)

  await page.getByRole('button', { name: 'Ambient motion' }).click()
  await expect.poll(() => moved(400), { timeout: 10_000 }).toBe(false)
})

test('a filtered list goes straight to its results; the companion stays away from the ring', async ({ page }) => {
  await page.goto('/en/work?skill=nextjs', { timeout: 90_000 })
  await expect(page.locator('[data-work-orbit]')).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1, name: 'Work' })).toBeVisible()
  await page.goto('/en/work', { waitUntil: 'load' })
  await page.waitForTimeout(3000)
  await expect(page.locator('[data-companion-dock][data-companion-away="false"]')).toHaveCount(0)
})

for (const appearance of ['day', 'night'] as const) {
  test(`axe and overflow, desktop and phone (${appearance})`, async ({ browser }) => {
    for (const viewport of [
      { width: 1440, height: 900 },
      { width: 360, height: 740 },
    ]) {
      for (const locale of ['en', 'ar']) {
        const context = await browser.newContext({ baseURL: BASE_URL, viewport, reducedMotion: 'reduce' })
        await context.addInitScript(seedStoredAppearance, appearance)
        const page = await context.newPage()
        await page.goto(`/${locale}/work`, { waitUntil: 'load', timeout: 90_000 })
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        )
        expect(overflow).toBeLessThanOrEqual(0)
        expect(formatViolations(await scanSeriousViolations(page)), `${locale} ${viewport.width}`).toEqual([])
        await context.close()
      }
    }
  })
}

test('no JavaScript: every project on the ring is a link', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: BASE_URL, javaScriptEnabled: false })
  const page = await context.newPage()
  await page.goto('/en/work', { timeout: 90_000 })
  for (const link of await cards(page).locator('a').all()) {
    await expect(link).toHaveAttribute('href', /\/en\/work\//)
    await expect(link).toBeVisible()
  }
  await context.close()
})
