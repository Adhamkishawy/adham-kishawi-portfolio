import { expect, test, type Browser, type BrowserContextOptions, type Page } from '@playwright/test'

import { seedStoredAppearance } from './helpers/appearance'
import { formatViolations, scanSeriousViolations } from './helpers/axe'

// The Home bookcase (specs/010-into-the-painting US2): one book per skill and
// his real books on the same shelves, one tab stop, arrows that follow the
// reading direction, and a book that opens as a modal dialog and goes back to
// its place. Needs the starter skills and books (`pnpm seed:starter`).
//
// Every test builds its own context, so the suite runs once (en-desktop).
test.beforeEach(() => {
  test.skip(test.info().project.name !== 'en-desktop', 'self-contained contexts; runs once')
  test.slow()
})

async function open(
  browser: Browser,
  locale: 'en' | 'ar',
  options: BrowserContextOptions & { appearance?: 'day' | 'night' } = {},
): Promise<Page> {
  const { appearance, ...contextOptions } = options
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...contextOptions })
  if (appearance) await context.addInitScript(seedStoredAppearance, appearance)
  const page = await context.newPage()
  await page.goto(`/${locale}`, { waitUntil: 'load' })
  await expect(page.locator('.case[data-ready]')).toHaveCount(1, { timeout: 30_000 })
  await page.locator('.case').scrollIntoViewIfNeeded()
  return page
}

const skills = (page: Page) => page.locator('.volume[data-kind="skill"]')
const books = (page: Page) => page.locator('.volume[data-kind="book"]')

for (const locale of ['en', 'ar'] as const) {
  test(`${locale}: skills and real books in one tab stop, browsed with the arrows`, async ({ browser }) => {
    const page = await open(browser, locale)
    expect(await skills(page).count()).toBeGreaterThanOrEqual(3)
    expect(await books(page).count()).toBeGreaterThanOrEqual(12)
    await expect(books(page).first()).toHaveAccessibleName(/\S — \S/)
    await expect(page.locator('.volume[tabindex="0"]')).toHaveCount(1)

    const all = page.locator('.volume')
    await all.first().focus()
    await page.keyboard.press(locale === 'ar' ? 'ArrowLeft' : 'ArrowRight')
    await expect(all.nth(1)).toBeFocused()
    await page.keyboard.press('End')
    await expect(all.last()).toBeFocused()
    await page.keyboard.press('Home')
    await page.keyboard.press('ArrowDown')
    await expect(books(page).and(page.locator(':focus'))).toHaveCount(1)
    await page.context().close()
  })

  test(`${locale}: a skill book opens, its paper answers, Escape puts it back`, async ({ browser }) => {
    const page = await open(browser, locale)
    const react = skills(page).filter({ hasText: 'React' })
    await react.focus()
    await page.keyboard.press('Enter')
    const dialog = page.getByRole('dialog', { name: 'React' })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('link').first()).toBeVisible()
    const cups = dialog.locator('.demo-cups button')
    await cups.nth(1).click()
    await expect(dialog.locator('.demo-count')).toHaveText(['0', '1', '0'])

    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(react).toBeFocused()

    await books(page).first().click()
    await expect(page.getByRole('dialog')).toBeVisible()
    // A click beside the book puts it back too (once it has flown past the edge).
    await page
      .locator('dialog')
      .evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)))
    await page.mouse.click(8, 450)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.context().close()
  })

  for (const appearance of ['day', 'night'] as const) {
    test(`${locale} ${appearance}: axe passes on the shelves and with a book open`, async ({ browser }) => {
      const page = await open(browser, locale, { appearance, reducedMotion: 'reduce' })
      expect(formatViolations(await scanSeriousViolations(page)), 'shelves').toEqual([])
      for (let i = 0; i < (await skills(page).count()); i++) {
        await skills(page).nth(i).click()
        await expect(page.getByRole('dialog')).toBeVisible()
        expect(formatViolations(await scanSeriousViolations(page)), `skill book ${i}`).toEqual([])
        await page.keyboard.press('Escape')
      }
      await books(page).first().click()
      expect(formatViolations(await scanSeriousViolations(page)), 'real book').toEqual([])
      await page.context().close()
    })
  }
}

test('phone: the open book fits the screen and scrolls inside itself', async ({ browser }) => {
  const page = await open(browser, 'ar', { viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true })
  await skills(page).first().tap()
  await expect(page.getByRole('dialog')).toBeVisible()
  const overflow = await page.evaluate(() => {
    const dialog = document.querySelector('dialog')!
    return [dialog.scrollWidth - dialog.clientWidth, document.documentElement.scrollWidth - document.documentElement.clientWidth]
  })
  expect(Math.max(...overflow)).toBeLessThanOrEqual(0)
  await page.context().close()
})

test('reduced motion: the book is open at once', async ({ browser }) => {
  const page = await open(browser, 'en', { reducedMotion: 'reduce' })
  await skills(page).first().click()
  await expect(page.getByRole('dialog')).toBeVisible()
  const running = await page.locator('dialog').evaluate((el) => el.getAnimations({ subtree: true }).length)
  expect(running).toBe(0)
  await page.context().close()
})

test('no JavaScript: skills lead to the work, books can be read', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false })
  const page = await context.newPage()
  await page.goto('/en')
  await expect(skills(page).first()).toHaveAttribute('href', /\/en\/work\?skill=/)
  await expect(books(page).first()).toBeVisible()
  await context.close()
})
