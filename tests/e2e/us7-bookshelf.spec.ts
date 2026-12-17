import { expect, test, type Browser, type BrowserContextOptions, type Page } from '@playwright/test'

import { seedStoredAppearance } from './helpers/appearance'
import { formatViolations, scanSeriousViolations } from './helpers/axe'

// The About-page bookshelf ("My bookshelf / مكتبتي"): real books as spine
// buttons in one roving tab stop. Arrows follow the reading direction (they
// flip in Arabic), Enter takes a book out (a disclosure card), Escape or a
// click elsewhere puts it back and returns focus to the spine. Needs the
// starter books (`pnpm seed:starter`) in the local database.
//
// Every test builds its own context (locale / appearance are the subject),
// so the suite runs once — in the en-desktop project.
test.beforeEach(() => {
  test.skip(test.info().project.name !== 'en-desktop', 'self-contained contexts; runs once')
  // Each test cold-loads /about in a fresh context; `next dev` can be slow to answer.
  test.slow()
})

const DESKTOP = { width: 1440, height: 900 }

async function openAbout(
  browser: Browser,
  locale: 'en' | 'ar',
  options: BrowserContextOptions & { appearance?: 'day' | 'night' } = {},
): Promise<Page> {
  const { appearance, ...contextOptions } = options
  const context = await browser.newContext({ viewport: DESKTOP, ...contextOptions })
  if (appearance) await context.addInitScript(seedStoredAppearance, appearance)
  const page = await context.newPage()
  await page.goto(`/${locale}/about`, { waitUntil: 'load' })
  const shelf = page.locator('#bookshelf')
  await shelf.scrollIntoViewIfNeeded()
  // Hydrated: the keyboard browsing and the card are live.
  await expect(shelf.locator('.bookcase[data-ready]')).toHaveCount(1, { timeout: 30_000 })
  return page
}

const spines = (page: Page) => page.locator('#bookshelf button.book-spine')
const card = (page: Page) => page.locator('#bookshelf .book-card')

for (const locale of ['en', 'ar'] as const) {
  const forward = locale === 'ar' ? 'ArrowLeft' : 'ArrowRight'
  const backward = locale === 'ar' ? 'ArrowRight' : 'ArrowLeft'

  test(`${locale}: the shelf renders real spines in one roving tab stop`, async ({ browser }) => {
    const page = await openAbout(browser, locale)

    await expect(page.locator('html')).toHaveAttribute('dir', locale === 'ar' ? 'rtl' : 'ltr')
    await expect(
      page.getByRole('heading', { level: 2, name: locale === 'ar' ? 'مكتبتي' : 'My bookshelf' }),
    ).toBeVisible()

    const count = await spines(page).count()
    expect(count).toBeGreaterThanOrEqual(12)
    await expect(spines(page).first()).toHaveAccessibleName(/\S — \S/)
    await expect(spines(page).first()).toHaveAttribute('tabindex', '0')
    await expect(page.locator('#bookshelf button.book-spine[tabindex="0"]')).toHaveCount(1)
    await expect(card(page)).toBeHidden()

    // Spines wrap onto more than one shelf row on desktop (never one scroller).
    const tops = await spines(page).evaluateAll((els) =>
      els.map((el) => Math.round(el.parentElement!.getBoundingClientRect().top)),
    )
    expect(new Set(tops).size).toBeGreaterThanOrEqual(2)
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)
  })

  test(`${locale}: arrows, Home/End, Enter and Escape`, async ({ browser }) => {
    const page = await openAbout(browser, locale)
    const first = spines(page).first()
    const second = spines(page).nth(1)
    const last = spines(page).last()

    await first.focus()
    await page.keyboard.press(forward)
    await expect(second).toBeFocused()
    await expect(second).toHaveAttribute('tabindex', '0')
    await expect(first).toHaveAttribute('tabindex', '-1')

    // The visual "next" in Arabic is to the LEFT of the previous spine.
    const [firstBox, secondBox] = [await first.boundingBox(), await second.boundingBox()]
    if (locale === 'ar') expect(secondBox!.x).toBeLessThan(firstBox!.x)
    else expect(secondBox!.x).toBeGreaterThan(firstBox!.x)

    await page.keyboard.press(backward)
    await expect(first).toBeFocused()
    await page.keyboard.press('End')
    await expect(last).toBeFocused()
    await page.keyboard.press('Home')
    await expect(first).toBeFocused()

    // ArrowDown jumps to the next shelf row.
    await page.keyboard.press('ArrowDown')
    const focusedTop = await page.evaluate(
      () => (document.activeElement as HTMLElement).parentElement!.getBoundingClientRect().top,
    )
    const firstTop = (await first.locator('xpath=..').boundingBox())!.y
    expect(focusedTop).toBeGreaterThan(firstTop + 10)
    await page.keyboard.press('Home')

    // Enter takes the book out.
    const name = (await first.locator('.book-spine-title').textContent())!.trim()
    await page.keyboard.press('Enter')
    await expect(first).toHaveAttribute('aria-expanded', 'true')
    await expect(card(page)).toBeVisible()
    await expect(card(page).getByRole('heading', { level: 3 })).toHaveText(name)
    await expect(first).toBeFocused()

    // Escape puts it back and focus stays on (returns to) the spine.
    await page.keyboard.press('Escape')
    await expect(card(page)).toBeHidden()
    await expect(first).toHaveAttribute('aria-expanded', 'false')
    await expect(first).toBeFocused()

    // From inside the card: the close button returns focus to the spine too.
    await page.keyboard.press('Enter')
    await expect(card(page)).toBeVisible()
    await card(page).getByRole('button').focus()
    await page.keyboard.press('Escape')
    await expect(card(page)).toBeHidden()
    await expect(first).toBeFocused()

    // A click elsewhere closes it.
    await first.click()
    await expect(card(page)).toBeVisible()
    await page.getByRole('heading', { level: 1 }).click()
    await expect(card(page)).toBeHidden()
  })

  for (const appearance of ['day', 'night'] as const) {
    test(`${locale} ${appearance}: axe passes with a book out`, async ({ browser }) => {
      const page = await openAbout(browser, locale, { appearance })
      // A favourite (gilt band) so the favourite mark is scanned too.
      const favourite = page.locator('#bookshelf button.book-spine[data-favorite]').first()
      await favourite.click()
      await expect(card(page)).toBeVisible()
      const violations = await scanSeriousViolations(page)
      expect(formatViolations(violations)).toEqual([])
    })
  }
}

test('reduced motion: spines do not move when taken out', async ({ browser }) => {
  const page = await openAbout(browser, 'en', { reducedMotion: 'reduce' })
  const first = spines(page).first()
  await first.click()
  await expect(card(page)).toBeVisible()
  const transform = await first.evaluate((el) => getComputedStyle(el).transform)
  expect(transform === 'none' || transform === 'matrix(1, 0, 0, 1, 0, 0)').toBe(true)
})
