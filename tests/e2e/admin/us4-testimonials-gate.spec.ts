import { expect, test, type Page } from '@playwright/test'

import { login } from '../helpers/login'

/**
 * T060 (US4, FR-021): the testimonials honesty gate LIVE, on the isolated 3101
 * admin server — the one suite allowed to MUTATE the testimonials collection,
 * because tests/e2e/admin/ runs serially (workers: 1) while the parallel
 * public projects only ever read it.
 *
 * The whole 0 → 1 → 2 lifecycle runs through the REAL admin UI (the dashboard
 * is how quotes will actually be added): publish one testimonial → the strip
 * stays hidden (1 < 2, in both locales); publish a second → `#testimonials`
 * appears with BOTH quotes; then delete both through the REST API so the
 * database returns to its seeded 0-quote state for the sibling admin-ar run
 * and every later suite.
 *
 * The file runs under BOTH admin-en and admin-ar against the same server, so
 * every admin label is matched with an EN|AR regex (like us3-content-dashboard).
 * The public-page assertions use explicit /en and /ar paths, independent of
 * the admin project's browser locale. 240 s: the first test absorbs the cold
 * `next dev` compile of the freshly booted 3101 server.
 */
test.setTimeout(240_000)

/** Two clearly-marked fixture quotes — test data only, deleted at the end. */
const FIXTURE_QUOTES = [
  {
    authorName: { en: 'E2E Fixture Reviewer One', ar: 'مراجع بيانات الاختبار واحد' },
    authorRole: { en: 'Fixture client', ar: 'عميل بيانات الاختبار' },
    quote: {
      en: 'A fixture quote used only by the automated tests.',
      ar: 'اقتباس من بيانات الاختبار بيستخدمه الاختبار الآلي بس.',
    },
  },
  {
    authorName: { en: 'E2E Fixture Reviewer Two', ar: 'مراجع بيانات الاختبار اتنين' },
    authorRole: { en: 'Fixture colleague', ar: 'زميل بيانات الاختبار' },
    quote: {
      en: 'A second fixture quote, still only for the automated tests.',
      ar: 'اقتباس تاني من بيانات الاختبار، لسه للاختبار الآلي بس.',
    },
  },
] as const

/** Click Save (Payload's single Save button on collection create/edit views). */
async function clickSave(page: Page) {
  await page.getByRole('button', { name: /^(Save|حفظ)$/ }).first().click()
}

/** Pick an option in a Payload React Select field (options render in a portal). */
async function chooseOption(page: Page, fieldSelector: string, name: RegExp) {
  await page.locator(`${fieldSelector} .rs__control`).click()
  await page.getByRole('option', { name }).click()
}

/** Create one PUBLISHED testimonial through the real admin form; return its id. */
async function createPublishedTestimonial(
  page: Page,
  fixture: (typeof FIXTURE_QUOTES)[number],
): Promise<number> {
  await page.goto('/admin/collections/testimonials/create')
  await expect(page.locator('#field-authorName__en')).toBeVisible({ timeout: 30_000 })
  await page.locator('#field-authorName__en').fill(fixture.authorName.en)
  await page.locator('#field-authorName__ar').fill(fixture.authorName.ar)
  await page.locator('#field-authorRole__en').fill(fixture.authorRole.en)
  await page.locator('#field-authorRole__ar').fill(fixture.authorRole.ar)
  await page.locator('#field-quote__en').fill(fixture.quote.en)
  await page.locator('#field-quote__ar').fill(fixture.quote.ar)
  await chooseOption(page, '#field-status', /^Published$|منشور/)

  const created = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === '/api/testimonials' &&
      r.request().method() === 'POST' &&
      r.ok(),
    { timeout: 60_000 },
  )
  await clickSave(page)
  const response = await created
  const { doc } = (await response.json()) as { doc: { id: number } }
  expect(doc.id).toBeGreaterThan(0)
  return doc.id
}

/** Poll Home until it settles: `#testimonials` absent in the given locale. */
async function expectStripHidden(page: Page, locale: 'en' | 'ar') {
  await expect(async () => {
    await page.goto(`/${locale}`)
    await expect(page.locator('#testimonials')).toHaveCount(0)
  }).toPass({ timeout: 60_000 })
}

test('0 → 1 → 2 published testimonials gate the Home strip in both locales', async ({ page }) => {
  await login(page)
  const createdIds: number[] = []

  try {
    // --- 0 published (the seeded state): the strip renders NOTHING. ---
    await expectStripHidden(page, 'en')
    await expectStripHidden(page, 'ar')

    // --- 1 published: STILL hidden — a single quote reads as cherry-picking. ---
    createdIds.push(await createPublishedTestimonial(page, FIXTURE_QUOTES[0]!))
    await expectStripHidden(page, 'en')
    await expectStripHidden(page, 'ar')

    // --- 2 published: the strip appears with BOTH quotes in both locales. ---
    createdIds.push(await createPublishedTestimonial(page, FIXTURE_QUOTES[1]!))
    await expect(async () => {
      await page.goto('/en')
      await expect(page.locator('#testimonials')).toBeVisible()
    }).toPass({ timeout: 60_000 })
    await expect(page.locator('#testimonials blockquote')).toHaveCount(2)
    await expect(page.locator('#testimonials')).toContainText(FIXTURE_QUOTES[0]!.quote.en)
    await expect(page.locator('#testimonials')).toContainText(FIXTURE_QUOTES[1]!.quote.en)

    await page.goto('/ar')
    await expect(page.locator('#testimonials blockquote')).toHaveCount(2)
    await expect(page.locator('#testimonials')).toContainText(FIXTURE_QUOTES[0]!.quote.ar)
    await expect(page.locator('#testimonials')).toContainText(FIXTURE_QUOTES[1]!.quote.ar)
  } finally {
    // --- Clean up through the REST API (admin session cookies ride along):
    //     back to the seeded 0-quote state no matter where the test failed. ---
    for (const id of createdIds) {
      const status = await page.evaluate(async (testimonialId: number) => {
        const response = await fetch(`/api/testimonials/${testimonialId}?depth=0`, {
          method: 'DELETE',
        })
        return response.status
      }, id)
      expect(status).toBe(200)
    }
  }

  // --- Back to 0 published: the strip hides again (belt and suspenders for
  //     the sibling admin-ar run and every later suite). ---
  await expectStripHidden(page, 'en')
})
