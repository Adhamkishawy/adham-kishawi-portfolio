import { expect, test, type Page } from '@playwright/test'

import { login } from '../helpers/login'

/**
 * T060 (US4, FR-021) — REVISED for the 2026-12-16 owner decision: the Home
 * page has NO testimonials section any more (src/app/(frontend)/[locale]/
 * page.tsx; specs/005-studio-immersion/spec.md "no testimonials section").
 * The old 0 → 1 → 2 strip lifecycle is therefore retired; the `>= 2`
 * published-only selector itself stays covered by tests/unit/honesty-rules
 * .test.ts (gateTestimonials + mapTestimonials).
 *
 * What this suite still proves LIVE, on the isolated 3101 admin server (the
 * one suite allowed to MUTATE the testimonials collection — tests/e2e/admin/
 * runs serially, workers: 1): quotes can still be published through the REAL
 * dashboard, and even with two published (the old threshold) Home renders no
 * `#testimonials` and none of the quote text, in both locales. Both quotes are
 * deleted through the REST API afterwards so the database returns to its
 * seeded 0-quote state for the sibling admin-ar run and every later suite.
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

/** Poll Home until it settles: no `#testimonials` and no fixture quote text. */
async function expectNoTestimonialsOnHome(page: Page, locale: 'en' | 'ar') {
  await expect(async () => {
    await page.goto(`/${locale}`)
    await expect(page.locator('#testimonials')).toHaveCount(0)
    for (const fixture of FIXTURE_QUOTES) {
      await expect(page.locator('main')).not.toContainText(fixture.quote[locale])
    }
  }).toPass({ timeout: 60_000 })
}

test('Home never renders a testimonials strip, even with two published quotes', async ({
  page,
}) => {
  await login(page)
  const createdIds: number[] = []

  try {
    // --- 0 published (the seeded state). ---
    await expectNoTestimonialsOnHome(page, 'en')
    await expectNoTestimonialsOnHome(page, 'ar')

    // --- 2 published through the real dashboard (the old strip threshold):
    //     Home still shows nothing — the section was removed on purpose. ---
    createdIds.push(await createPublishedTestimonial(page, FIXTURE_QUOTES[0]!))
    createdIds.push(await createPublishedTestimonial(page, FIXTURE_QUOTES[1]!))
    await expectNoTestimonialsOnHome(page, 'en')
    await expectNoTestimonialsOnHome(page, 'ar')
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
})
