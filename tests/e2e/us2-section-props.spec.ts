import { expect, test, type Page } from '@playwright/test'

/**
 * T020 (US2, FR-008 / FR-015 / FR-021): the 9 reusable section props and their
 * canonical `data-perch` anchors, against the same two servers as
 * us4-honesty-empty-states.spec.ts:
 *
 * - the ISOLATED admin server (3101, `.wrangler/e2e-state`) seeded by
 *   tests/e2e/admin/seed-e2e.ts — fixtures populate every framed surface:
 *   Home (lead featured monitor + skills shelf + the always-on contact desk),
 *   the `/work` lead card, the About timeline (the seed ships NO About photo),
 *   the Services process board + FAQ notebook, the FAQ notebook, the Resume
 *   skills shelf, and the footer doormat on every route. The seed also ships
 *   ZERO testimonials, so the strict `>= 2` omission and the photo-unset
 *   omission are proven on the very same fixtures.
 *
 * - the PUBLIC dev server (3100) whose Feature-002 collections stay empty —
 *   every conditional prop (perch AND ornament shell) must vanish completely,
 *   while the always-on contact desk and the footer doormat keep rendering.
 *   These checks guard themselves like us4: if the local database happens to
 *   have published content, the affected test skips instead of lying.
 *
 * Print emulation on `/en/resume` proves `.studio-prop-ornament` disappears
 * (FR-015) while the framed CV content itself keeps printing.
 */
const LOCAL_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3100'
const SEEDED_URL = 'http://localhost:3101'
const AGAINST_LOCAL = !process.env.E2E_BASE_URL
const AGAINST_SEED = !process.env.E2E_BASE_URL

/** The 9 prop perches (contracts/studio-slots.md §2) → their swappable slot ids. */
const PROP_PERCH_TO_SLOT: Record<string, string> = {
  'featured-monitor': 'prop-featured-monitor',
  'skills-shelf': 'prop-skills-shelf',
  'process-board': 'prop-process-board',
  'testimonials-cards': 'prop-testimonials-cards',
  'timeline-calendar': 'prop-timeline-calendar',
  'about-photo': 'prop-about-photo',
  'faq-notebook': 'prop-faq-notebook',
  'contact-desk': 'prop-contact-desk',
  'footer-doormat': 'prop-footer-doormat',
}

const ALL_PROP_PERCHES = Object.keys(PROP_PERCH_TO_SLOT)

const SEEDED_PAGES: Array<{ path: string; perches: string[]; absentPerches: string[] }> = [
  {
    path: '/en',
    perches: ['hero-stage'],
    absentPerches: ['testimonials-cards', 'about-photo', 'timeline-calendar', 'process-board', 'faq-notebook'],
  },
  {
    path: '/ar',
    perches: ['hero-stage'],
    absentPerches: ['testimonials-cards'],
  },
  { path: '/en/work', perches: [], absentPerches: [] },
  { path: '/ar/work', perches: [], absentPerches: [] },
  { path: '/en/about', perches: ['timeline-calendar'], absentPerches: ['about-photo'] },
  { path: '/en/services', perches: ['process-board'], absentPerches: ['faq-notebook'] },
  { path: '/en/resume', perches: ['skills-shelf'], absentPerches: ['timeline-calendar'] },
]

/**
 * One prop perch renders exactly once, hosts exactly one ornament wrapper, and
 * that wrapper keeps the unmirrored-RTL invariants (contracts/studio-slots.md
 * §1): `dir="ltr"`, `aria-hidden="true"`, the slot's `data-studio-slot` id and
 * a visible inline SVG.
 */
async function expectPropPerch(page: Page, perch: string, hostSelector?: string) {
  const host = page.locator(hostSelector ?? `[data-perch="${perch}"]`)
  await expect(host).toHaveCount(1)

  const ornament = host.locator('.studio-prop-ornament')
  await expect(ornament).toHaveCount(1)
  await expect(ornament).toBeVisible()
  await expect(ornament).toHaveAttribute('dir', 'ltr')
  await expect(ornament).toHaveAttribute('aria-hidden', 'true')
  await expect(ornament).toHaveAttribute('data-studio-slot', PROP_PERCH_TO_SLOT[perch]!)
  await expect(ornament.locator('svg')).toBeVisible()
}

// ---------------------------------------------------------------------------
// 1. Populated surfaces on the seeded server (3101).
// ---------------------------------------------------------------------------
test.describe('section props on the seeded server', () => {
  test.skip(!AGAINST_SEED, 'needs the deterministic e2e seed fixtures')
  test.use({ baseURL: SEEDED_URL })

  test('every populated surface carries its canonical perch and one clean ornament', async ({
    page,
  }) => {
    // 8 navigations against a cold `next dev`: routes compile on first hit.
    test.setTimeout(480_000)

    for (const { path, perches, absentPerches } of SEEDED_PAGES) {
      await page.goto(path, { timeout: 90_000 })

      for (const perch of absentPerches) {
        await expect(page.locator(`[data-perch="${perch}"]`)).toHaveCount(0)
      }

      for (const perch of perches) {
        if (perch === 'hero-stage') {
          await expect(page.locator('[data-perch="hero-stage"]')).toHaveCount(1)
          continue
        }
        await expectPropPerch(
          page,
          perch,
          perch === 'footer-doormat' ? 'footer[data-perch="footer-doormat"]' : undefined,
        )
      }

      if (path === '/en') {
        await expect(page.locator('#featured-work')).toBeVisible()
        await expect(page.locator('#skills')).toBeVisible()
        await expect(page.locator('#contact')).toBeVisible()
      }

      if (path === '/en/work' || path === '/ar/work') {
        // 2026-12-16: the Work index renders clean paper ProjectCards
        // (screenshot on top, text below) — one stretched title link each.
        const card = page.locator('main article[data-project-card]').first()
        await expect(card).toBeVisible()
        await expect(card.locator('a[data-card-link]')).toHaveCount(1)
      }

      if (path === '/en/about') {
        // Exactly ONE timeline calendar per page, on the FIRST populated
        // timeline section (experience, per the seed) — never a duplicate.
        await expect(
          page.locator('[aria-labelledby="experience-heading"][data-perch="timeline-calendar"]'),
        ).toHaveCount(1)
        await expect(
          page.locator('[aria-labelledby="education-heading"][data-perch="timeline-calendar"]'),
        ).toHaveCount(0)
      }

      if (path === '/en/services') {
        await expect(
          page.locator('[aria-labelledby="process-heading"][data-perch="process-board"]'),
        ).toBeVisible()
      }

      if (path === '/en/resume') {
        // The skills block keeps its print-avoid-break contract while framed.
        await expect(
          page.locator('[data-perch="skills-shelf"].print-avoid-break'),
        ).toBeVisible()
      }
    }
  })

  test('ornaments stay unmirrored (dir="ltr", no scaleX(-1)) in Arabic RTL', async ({ page }) => {
    test.setTimeout(240_000)

      for (const path of ['/ar/about', '/ar/services']) {
        await page.goto(path, { timeout: 90_000 })
        await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')

        const ornaments = page.locator('.studio-prop-ornament')
        const count = await ornaments.count()
        expect(count).toBeGreaterThanOrEqual(1)

      for (let i = 0; i < count; i += 1) {
        const ornament = ornaments.nth(i)
        await expect(ornament).toHaveAttribute('dir', 'ltr')
        await expect(ornament).toHaveAttribute('aria-hidden', 'true')

        const scaleX = await ornament.locator('svg').evaluate((el) => {
          const transform = getComputedStyle(el).transform
          return transform === 'none' ? 1 : new DOMMatrix(transform).a
        })
        expect(scaleX).toBe(1)
      }
    }
  })

  test('print emulation on /resume hides every ornament while CV content keeps printing', async ({
    page,
  }) => {
    test.setTimeout(180_000)

    await page.goto('/en/resume', { timeout: 90_000 })
    const skillsSection = page.locator('[data-perch="skills-shelf"]')
    await expect(skillsSection).toBeVisible()

    await page.emulateMedia({ media: 'print' })

    // FR-015: skills shelf ornament disappears…
    const ornaments = page.locator('.studio-prop-ornament')
    const count = await ornaments.count()
    expect(count).toBeGreaterThanOrEqual(1)
    for (let i = 0; i < count; i += 1) {
      await expect(ornaments.nth(i)).toBeHidden()
      await expect(ornaments.nth(i)).toHaveCSS('display', 'none')
    }
    // …the site chrome goes with them, but the framed section itself prints.
    await expect(page.locator('footer')).toBeHidden()
    await expect(skillsSection).toBeVisible()
  })
})

// ---------------------------------------------------------------------------
// 2. Honest omission on the unseeded public server (3100): zero orphan shells.
// ---------------------------------------------------------------------------
test.describe('section props on empty collections (unseeded server)', () => {
  test.skip(!AGAINST_LOCAL, 'needs the unseeded local 3100 dev server')
  test.use({ baseURL: LOCAL_URL })

  test('Home renders only the always-on hero + contact props when collections are empty', async ({
    page,
  }) => {
    test.setTimeout(240_000)

    for (const locale of ['en', 'ar'] as const) {
      await page.goto(`/${locale}`, { timeout: 90_000 })

      const optionalBands = page.locator(
        'main #featured-work, main #services, main #testimonials, main #skills',
      )
      if ((await optionalBands.count()) > 0) {
        test.skip(
          true,
          `/${locale} has eligible published content on the local server — the empty-state omission does not apply`,
        )
      }

      // Zero conditional perches anywhere on the page (about/work/services
      // props can never leak onto Home, but the registry is the contract).
      for (const perch of ALL_PROP_PERCHES) {
        if (perch === 'contact-desk' || perch === 'footer-doormat') continue
        await expect(page.locator(`[data-perch="${perch}"]`)).toHaveCount(0)
      }

      // The hero stage stays active cleanly; inner cartoon prop ornaments removed from Home.
      await expect(page.locator('[data-perch="hero-stage"]')).toHaveCount(1)
      await expect(page.locator('main .studio-prop-ornament')).toHaveCount(0)

      // us4 regression guard: hero + story teaser + closing contact stay direct sections.
      await expect(page.locator('main > section')).toHaveCount(3)
    }
  })

  test('inner pages with empty collections emit zero props (footer doormat excepted)', async ({
    page,
  }) => {
    test.setTimeout(480_000)

    for (const locale of ['en', 'ar'] as const) {
      for (const path of ['/work', '/services', '/resume', '/about']) {
        await page.goto(`/${locale}${path}`, { timeout: 90_000 })

        if (path === '/about') {
          // About's honest empty state is omission itself (no notice): guard
          // on the real content markers — photo + timeline headings.
          const hasContent =
            (await page.locator('main img').count()) > 0 ||
            (await page.locator('#experience-heading, #education-heading').count()) > 0
          if (hasContent) {
            test.skip(
              true,
              `/${locale}${path} has published content on the local server — the empty-state omission does not apply`,
            )
          }
          await expect(page.locator('[data-perch="about-photo"]')).toHaveCount(0)
          await expect(page.locator('[data-perch="timeline-calendar"]')).toHaveCount(0)
        } else {
          const notice = page.locator('[data-empty-collection]')
          // Partially-seeded local servers (the visual-QA rounds seeded some
          // collections only) legitimately mix an empty-collection notice with
          // another collection's props — the zero-props guarantee targets a
          // fully unseeded server, so skip on ANY published content marker.
          const hasOtherContent =
            path === '/services' &&
            (await page.locator('main [data-perch="process-board"]').count()) > 0
          if ((await notice.count()) === 0 || hasOtherContent) {
            test.skip(
              true,
              `/${locale}${path} has published content on the local server — the empty-state omission does not apply`,
            )
          }
          await expect(notice).toBeVisible()
        }

        // No conditional perch and no ornament shell anywhere in main.
        for (const perch of ALL_PROP_PERCHES) {
          if (perch === 'footer-doormat') continue
          await expect(page.locator(`main [data-perch="${perch}"]`)).toHaveCount(0)
        }
        await expect(page.locator('main .studio-prop-ornament')).toHaveCount(0)

        // The doormat rug was removed from footer per Adham's review.
        await expect(page.locator('footer [data-coffee-anchor]')).toHaveCount(1)
      }
    }
  })
})
