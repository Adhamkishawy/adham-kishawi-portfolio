import { expect, test, type Browser, type BrowserContextOptions, type Page } from '@playwright/test'

import { seedStoredAppearance } from './helpers/appearance'
import { formatViolations, scanSeriousViolations } from './helpers/axe'

// Home's sections live on the room's objects (specs/012-room-objects): the
// camera comes in until the page rests on the monitor, the board and the
// frames. Every test builds its own context, so the suite runs once.
test.beforeEach(() => {
  test.skip(test.info().project.name !== 'en-desktop', 'self-contained contexts; runs once')
  test.slow()
})

type Options = BrowserContextOptions & { appearance?: 'day' | 'night' }

async function open(browser: Browser, path: string, { appearance, ...options }: Options = {}): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options })
  if (appearance) await context.addInitScript(seedStoredAppearance, appearance)
  const page = await context.newPage()
  await page.goto(path, { waitUntil: 'load', timeout: 90_000 })
  if (options.reducedMotion !== 'reduce' && options.javaScriptEnabled !== false) {
    await expect(page.locator('html')).toHaveAttribute('data-studio-stage', 'live', { timeout: 30_000 })
  }
  return page
}

const objects = (page: Page) =>
  page.locator('[data-room-object]').evaluateAll((nodes) => nodes.map((n) => (n as HTMLElement).dataset.station!))

/** Scrolls until the section rests on its object, as a visitor would stop to read it. */
async function rest(page: Page, station: string) {
  await page.evaluate((id) => {
    const node = document.querySelector<HTMLElement>(`[data-room-object][data-station="${id}"]`)!
    const shifted = node.style.transform
    node.style.transform = 'none'
    const rect = node.getBoundingClientRect()
    node.style.transform = shifted
    window.scrollTo(0, rect.top + window.scrollY - Math.max(104, (window.innerHeight - rect.height) / 2) + 8)
  }, station)
  await page.waitForTimeout(1500)
}

for (const [locale, viewport] of [
  ['en', { width: 1440, height: 900 }],
  ['ar', { width: 1280, height: 760 }],
  ['ar', { width: 390, height: 844 }],
] as const) {
  test(`at rest an object is plain page: no shift, readable, in place (${locale} ${viewport.width})`, async ({ browser }) => {
    const page = await open(browser, `/${locale}`, { viewport })
    const stations = await objects(page)
    expect(stations.length).toBeGreaterThan(0)
    for (const station of stations) {
      await rest(page, station)
      const node = page.locator(`[data-room-object][data-station="${station}"]`)
      expect(await node.evaluate((el) => [getComputedStyle(el).transform, getComputedStyle(el).opacity]), station).toEqual(['none', '1'])
      await expect(node.getByRole('heading', { level: 2 })).toBeInViewport()
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(overflow).toBeLessThanOrEqual(0)
    }
    await page.context().close()
  })
}

for (const appearance of ['day', 'night'] as const) {
  test(`axe passes at every object (${appearance})`, async ({ browser }) => {
    test.setTimeout(240_000)
    const page = await open(browser, '/en', { appearance })
    for (const station of await objects(page)) {
      await rest(page, station)
      expect(formatViolations(await scanSeriousViolations(page)), station).toEqual([])
    }
    await page.context().close()
  })
}

test('a note comes off the board, unfolds, and Escape pins it back', async ({ browser }) => {
  const page = await open(browser, '/en')
  test.skip((await page.locator('.note').count()) === 0, 'no published Home services in this database')
  await rest(page, 'board')
  const note = page.locator('.note').first()
  const title = (await note.locator('.note-title').textContent())!
  await note.click()
  const dialog = page.getByRole('dialog', { name: title })
  await expect(dialog.getByRole('link', { name: 'Talk to me about it' })).toBeVisible()
  await dialog.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)))
  expect(formatViolations(await scanSeriousViolations(page))).toEqual([])
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(note).toBeFocused()
  await page.context().close()
})

test('projects change on the monitor by name, by hand and by key', async ({ browser }) => {
  const page = await open(browser, '/en')
  const names = page.locator('.dock-app')
  test.skip((await names.count()) < 2, 'needs two featured projects')
  await rest(page, 'monitor')
  const shown = page.locator('.glass > [data-current] h3')
  const first = (await shown.textContent())!
  await names.nth(1).click()
  await expect(shown).not.toHaveText(first)

  const glass = (await page.locator('.glass').boundingBox())!
  const y = glass.y + glass.height * 0.25
  // From the picture, then from the words beside it (one big link): neither opens the project.
  for (const [from, to] of [[0.55, 0.1], [0.85, 0.4]]) {
    const showing = (await shown.textContent())!
    await expect(page.locator('.glass')).not.toHaveAttribute('data-liquid')
    await page.mouse.move(glass.x + glass.width * from, y)
    await page.mouse.down()
    await page.mouse.move(glass.x + glass.width * to, y, { steps: 10 })
    await page.mouse.up()
    await expect(shown).not.toHaveText(showing)
    await expect(page).toHaveURL(/\/en$/)
  }

  await names.nth(0).focus()
  const before = (await shown.textContent())!
  await page.keyboard.press('ArrowRight')
  await expect(shown).not.toHaveText(before)
  await page.context().close()
})

test('Tab into an object from far away brings the camera to it', async ({ browser }) => {
  const page = await open(browser, '/en')
  test.skip((await page.locator('.note').count()) === 0, 'no published Home services in this database')
  await page.locator('.note').first().focus()
  await expect(page.locator('.note').first()).toBeInViewport()
  await expect
    .poll(() => page.locator('[data-room-object="board"]').evaluate((el) => getComputedStyle(el).opacity), { timeout: 10_000 })
    .toBe('1')
  await page.context().close()
})

for (const [name, options] of [
  ['reduced motion', { reducedMotion: 'reduce' }],
  ['no JavaScript', { javaScriptEnabled: false }],
] as const) {
  test(`${name}: the same objects, still, with everything on them`, async ({ browser }) => {
    const page = await open(browser, '/en', options)
    for (const node of await page.locator('[data-room-object]').all()) {
      await expect(node).toBeVisible()
      expect(await node.evaluate((el) => getComputedStyle(el).transform)).toBe('none')
    }
    if (name === 'no JavaScript') {
      for (const project of await page.locator('.glass h3 a').all()) await expect(project).toBeVisible()
      for (const note of await page.locator('.note').all()) await expect(note).toHaveAttribute('href', '/en/services')
    }
    await page.context().close()
  })
}
