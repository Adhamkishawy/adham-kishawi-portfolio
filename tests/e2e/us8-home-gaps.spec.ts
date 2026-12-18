import { expect, test, type Page } from '@playwright/test'

import { seedStoredAppearance } from './helpers/appearance'
import { formatViolations, scanSeriousViolations } from './helpers/axe'

// Home gaps (Dec 2026 competitor review): experience at the frames station,
// the process row under the service cards, the published-work count, the
// Cairo local time and click-to-copy email (Home contact + footer), and the
// starting-price gate (off by default). Runs against the local dev data
// (starter content), so every check tolerates empty collections the way the
// page does: a section that has no content is simply not there.

type Locale = 'en' | 'ar'

const localeOf = (projectName: string): Locale => (projectName === 'ar-desktop' ? 'ar' : 'en')

const TEXT = {
  en: {
    experience: 'Experience',
    fullStory: 'Full story',
    process: "How we'll work",
    allWork: /^All work \([0-9]+\)$/,
    cairo: 'Cairo',
    copy: 'Copy email address',
    copied: 'Copied!',
    time: /^\d{1,2}:\d{2}\s?[AP]M$/,
  },
  ar: {
    experience: 'الخبرة',
    fullStory: 'القصة كاملة',
    process: 'هنبقى شغالين إزاي',
    allWork: /^كل الشغل \([٠-٩]+\)$/,
    cairo: 'القاهرة',
    copy: 'انسخ البريد الإلكتروني',
    copied: 'تم النسخ!',
    time: /^[٠-٩]{1,2}:[٠-٩]{2}\s?[صم]$/,
  },
} as const

test.beforeEach(() => {
  // Cold dev compiles of the Home page can be slow.
  test.slow()
})

async function openHome(page: Page, locale: Locale) {
  await page.goto(`/${locale}`, { waitUntil: 'load', timeout: 90_000 })
}

test('frames station: experience timeline + slim story teaser, one station, one vista', async ({
  page,
}) => {
  const locale = localeOf(test.info().project.name)
  const t = TEXT[locale]
  await openHome(page, locale)

  await expect(page.locator('[data-studio-day] [data-station="frames"]')).toHaveCount(1)
  await expect(page.locator('[data-station-vista="frames"]')).toHaveCount(1)

  const experience = page.locator('#experience')
  if ((await experience.count()) === 0) {
    // No published experience: the full story teaser stands in (as before).
    await expect(page.locator('#studio-story-teaser[data-station="frames"]')).toBeVisible()
    return
  }

  await expect(experience).toHaveAttribute('data-station', 'frames')
  await experience.scrollIntoViewIfNeeded()
  await expect(
    experience.getByRole('heading', { level: 2, name: t.experience }),
  ).toBeVisible()
  const rows = experience.locator('ol > li')
  expect(await rows.count()).toBeGreaterThan(0)
  expect(await rows.count()).toBeLessThanOrEqual(3)
  // Role + organization in one heading, then the timeframe.
  await expect(rows.first().locator('h3')).toHaveText(/\S/)
  await expect(rows.first().locator('p').first()).toHaveText(/\S/)
  await expect(experience.locator(`a[href="/${locale}/about"]`)).toHaveText(t.fullStory)
  await expect(experience.locator(`a[href="/${locale}/about#studio-story"]`)).toBeVisible()
  // The old full band is gone while the experience shows.
  await expect(page.locator('#studio-story-teaser')).toHaveCount(0)
})

test('board station: the process row sits under the service cards, numbered in order', async ({
  page,
}) => {
  const locale = localeOf(test.info().project.name)
  const t = TEXT[locale]
  await openHome(page, locale)

  const services = page.locator('#services')
  test.skip((await services.count()) === 0, 'no published Home services in this database')

  const row = services.locator('[data-home-process]')
  if ((await row.count()) === 0) return // no published steps: omitted

  await row.scrollIntoViewIfNeeded()
  await expect(row.getByRole('heading', { level: 3, name: t.process })).toBeVisible()
  const steps = row.getByRole('list', { name: t.process }).getByRole('listitem')
  expect(await steps.count()).toBeGreaterThan(0)
  // The row comes after the cards in the same section (DOM order).
  const cardsBeforeRow = await page.evaluate(() => {
    const list = document.querySelector('#services ul')
    const process = document.querySelector('#services [data-home-process]')
    return Boolean(
      list && process && list.compareDocumentPosition(process) & Node.DOCUMENT_POSITION_FOLLOWING,
    )
  })
  expect(cardsBeforeRow).toBe(true)
})

test('featured work: "All work (N)" counts the published projects', async ({ page }) => {
  const locale = localeOf(test.info().project.name)
  await openHome(page, locale)

  const link = page.locator(`#featured-work a[href="/${locale}/work"]`)
  test.skip((await page.locator('#featured-work').count()) === 0, 'no featured projects')
  await expect(link).toHaveText(TEXT[locale].allWork)

  const shown = (await link.textContent())!.match(/\(([0-9٠-٩]+)\)/)![1]
  const count = Number(shown.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)))

  // The /work grid lists every published project once.
  await page.goto(`/${locale}/work`, { waitUntil: 'load', timeout: 90_000 })
  const slugs = await page
    .locator(`main a[href^="/${locale}/work/"]`)
    .evaluateAll((links) => new Set(links.map((a) => a.getAttribute('href'))).size)
  expect(count).toBe(slugs)
})

test('Cairo local time: label on the server, time after mount, ticks with the clock', async ({
  page,
}) => {
  const locale = localeOf(test.info().project.name)
  const t = TEXT[locale]
  // 00:14:30 UTC = 2:14 AM in Cairo (UTC+2 in December).
  await page.clock.setFixedTime(new Date('2026-12-17T00:14:30Z'))
  await openHome(page, locale)

  const clock = page.locator('#contact [data-cairo-clock]')
  await expect(clock).toHaveCount(1)
  await expect(clock).toHaveAttribute('aria-live', 'off')
  await expect(clock).toContainText(t.cairo)
  const time = clock.locator('time')
  await expect(time).toHaveText(t.time)
  await expect(time).toHaveAttribute('datetime', '02:14')
  await expect(time).toHaveText(locale === 'ar' ? /٢:١٤/ : /^2:14\s?AM$/)
  await expect(page.locator('footer [data-cairo-clock]')).toHaveCount(0)

  // A minute later (the tab coming back into view triggers a catch-up tick).
  await page.clock.setFixedTime(new Date('2026-12-17T00:15:05Z'))
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(page.locator('#contact [data-cairo-clock] time')).toHaveAttribute(
    'datetime',
    '02:15',
  )
})

test('the server HTML carries the Cairo label but no time (no hydration mismatch)', async ({
  request,
}) => {
  const locale = localeOf(test.info().project.name)
  const response = await request.get(`/${locale}`, { timeout: 90_000 })
  const html = await response.text()
  const clocks = html.match(/<span[^>]*data-cairo-clock[^>]*>[\s\S]*?<\/time>/g) ?? []
  expect(clocks.length).toBeGreaterThanOrEqual(1)
  for (const clock of clocks) {
    expect(clock).toContain(TEXT[locale].cairo)
    expect(clock).toMatch(/<time[^>]*><\/time>/)
  }
})

test('click-to-copy email: copies, says "Copied" politely, keyboard works', async ({
  page,
  context,
}) => {
  const locale = localeOf(test.info().project.name)
  const t = TEXT[locale]
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await openHome(page, locale)

  const mailto = page.locator('#contact a[href^="mailto:"]')
  test.skip((await mailto.count()) === 0, 'no owner email in settings')
  const email = (await mailto.getAttribute('href'))!.replace('mailto:', '')

  const contact = page.locator('#contact')
  await contact.scrollIntoViewIfNeeded()
  const copy = contact.getByRole('button', { name: t.copy })
  await copy.focus()
  await page.keyboard.press('Enter')
  await expect(contact.getByRole('button', { name: t.copied })).toBeVisible()
  await expect(contact.getByRole('status')).toHaveText(t.copied)
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(email)

  // Removed duplicate CopyEmailButton from compact footer per Adham's review.
  await expect(page.locator('footer').getByRole('button', { name: t.copy })).toHaveCount(0)
})

test('starting prices stay hidden while the Site settings toggle is off (default)', async ({
  page,
}) => {
  const locale = localeOf(test.info().project.name)
  await openHome(page, locale)
  await expect(page.locator('#services [data-service-price]')).toHaveCount(0)
  await page.goto(`/${locale}/services`, { waitUntil: 'load', timeout: 90_000 })
  await expect(page.locator('main [data-service-price]')).toHaveCount(0)
})

for (const appearance of ['day', 'night'] as const) {
  test(`axe: the new Home pieces stay clean (${appearance})`, async ({ page }) => {
    test.skip(
      test.info().project.name === 'mobile-360',
      'one desktop scan per locale/appearance is enough here',
    )
    const locale = localeOf(test.info().project.name)
    await page.addInitScript(seedStoredAppearance, appearance)
    await openHome(page, locale)
    for (const id of ['#services', '#experience', '#contact']) {
      const section = page.locator(id)
      if ((await section.count()) === 0) continue
      await section.scrollIntoViewIfNeeded()
      // Let the scroll-batched reveals finish before measuring contrast.
      await page.waitForTimeout(1_500)
    }
    const violations = await scanSeriousViolations(page)
    expect(formatViolations(violations)).toEqual([])
  })
}
