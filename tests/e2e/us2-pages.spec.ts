import { expect, test } from '@playwright/test'

/**
 * T042/T054 (US2): the About, Services, Resume, FAQ and Privacy pages plus the
 * Home services strip and full-route language switching — in English and
 * Egyptian Arabic (RTL).
 *
 * These tests run against the ISOLATED e2e server (port 3101, Miniflare state
 * `.wrangler/e2e-state`) booted by Playwright's admin webServer, because that
 * is the only server seeded with the deterministic US2 fixtures from
 * tests/e2e/admin/seed-e2e.ts (timeline + services + process steps + FAQ +
 * privacy policy + CV PDF links). When E2E_BASE_URL points at a deployed
 * preview there are no fixtures, so the fixture-specific describes skip
 * themselves; only the fixture-free language-switch walk runs.
 *
 * Next.js 16 <Activity mode="hidden">: client <Link> navigations keep up to 3
 * visited routes alive inside hidden <div hidden> wrappers, so after link
 * clicks every assertion scopes to the visible shell — getByRole (excludes
 * hidden DOM), `main:visible`, `header:visible`, `footer:visible` — and URL
 * waits carry { timeout: 20_000 } so first-hit dev compilation never flakes.
 */
const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3101'
const AGAINST_SEED = !process.env.E2E_BASE_URL

test.use({ baseURL: BASE_URL })

const ALL_ROUTES = ['', '/work', '/about', '/services', '/resume', '/faq', '/privacy']

// ---------------------------------------------------------------------------
// 0. Fixture-free (SC-004/FR-009): switching EN ↔ AR from the header keeps the
//    exact route on all seven public pages, and the document direction flips.
// ---------------------------------------------------------------------------
test.describe('language switch across all routes', () => {
  test('keeps the exact route and flips dir in both directions', async ({ page }) => {
    test.setTimeout(420_000)

    for (const path of ALL_ROUTES) {
      await page.goto(`/en${path}`, { timeout: 90_000 })

      await page.locator('header:visible a[hreflang="ar"]').click()
      await expect(page).toHaveURL(`/ar${path}`, { timeout: 45_000 })
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')

      await page.locator('header:visible a[hreflang="en"]').click()
      await expect(page).toHaveURL(`/en${path}`, { timeout: 45_000 })
      await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')
    }
  })
})

// The fixture-dependent suites below need the seeded e2e database.
test.describe('navigation', () => {
  test.skip(!AGAINST_SEED, 'needs the deterministic e2e seed fixtures')

  test('header links reach every main route with aria-current', async ({ page }) => {
    test.setTimeout(360_000)
    await page.goto('/en', { timeout: 90_000 })

    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('Adham Kishawi')

    const stops: Array<{
      link: string
      url: string
      h1: string
      inHeaderNav: boolean
    }> = [
      {
        link: 'header:visible nav a[href="/en/work"]:visible',
        url: '/en/work',
        h1: 'Work',
        inHeaderNav: true,
      },
      {
        link: 'header:visible nav a[href="/en/about"]:visible',
        url: '/en/about',
        h1: 'I build the whole thing',
        inHeaderNav: true,
      },
      {
        link: 'header:visible nav a[href="/en/services"]:visible',
        url: '/en/services',
        h1: 'Services',
        inHeaderNav: true,
      },
      {
        link: 'header:visible nav a[href="/en/resume"]:visible',
        url: '/en/resume',
        h1: 'Adham Kishawi',
        inHeaderNav: true,
      },
      {
        // Home is the AK brand mark since the floating nav (d4cf974) — it sits
        // outside the nav list, which carries no "Home" item (so no
        // aria-current inside the nav on Home).
        link: 'header:visible a[href="/en"]:not([hreflang])',
        url: '/en',
        h1: 'Adham Kishawi',
        inHeaderNav: false,
      },
    ]

    // Below `lg` (mobile-360) the nav list lives in the menu drawer, which only
    // renders while open (FloatingMobileDrawer) — open it before using it. The
    // desktop nav stays in the DOM (display: none), hence `:visible` on links.
    // aria-controls is only set while the drawer exists (it must point at a
    // real element), so find the toggle by its own hook.
    const menuButton = page.locator('header:visible button[data-mobile-menu-toggle]')
    const openMenuIfCompact = async () => {
      if (!(await menuButton.isVisible())) return
      if ((await menuButton.getAttribute('aria-expanded')) !== 'true') await menuButton.click()
      await expect(page.locator('#studio-mobile-nav nav')).toBeVisible()
    }
    const closeMenuIfOpen = async () => {
      if ((await menuButton.isVisible()) && (await menuButton.getAttribute('aria-expanded')) === 'true') {
        await menuButton.click()
        await expect(page.locator('#studio-mobile-nav')).toHaveCount(0)
      }
    }

    for (const { link, url, h1, inHeaderNav } of stops) {
      if (link.includes(' nav ')) await openMenuIfCompact()
      const target = page.locator(link)
      await target.scrollIntoViewIfNeeded()
      // Keyboard Enter avoids Next.js dev mode's floating bottom-corner portal overlay.
      await target.focus()
      await page.keyboard.press('Enter')
      await expect(page).toHaveURL(url, { timeout: 45_000 })
      await openMenuIfCompact()
      if (inHeaderNav) {
        // The visible header marks the active route (contracts/routes.md §3).
        await expect(page.locator('header:visible nav a[aria-current="page"]:visible')).toHaveAttribute(
          'href',
          url,
        )
      } else {
        await expect(page.locator('header:visible nav a[aria-current="page"]:visible')).toHaveCount(0)
      }
      await closeMenuIfOpen()
      await expect(page.getByRole('heading', { level: 1 })).toContainText(h1)
    }
  })

  // The footer carries no page links (Adham, 2026-12-26): what happens to a
  // message is answered next to the form that sends it.
  test('the contact form leads to the privacy page, the footer to no page', async ({ page }) => {
    await page.goto('/en/contact', { timeout: 90_000 })
    await expect(page.locator('footer a[href^="/"]')).toHaveCount(0)
    const link = page.locator('main:visible a[href="/en/privacy"]')
    await link.focus()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL('/en/privacy', { timeout: 45_000 })
    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('Privacy')
  })
})

// ---------------------------------------------------------------------------
// 1. About (FR-010): story, optional photo omitted, values, spoken languages,
//    compact experience + education timeline; drafts never leak.
// ---------------------------------------------------------------------------
test.describe('About page', () => {
  test.skip(!AGAINST_SEED, 'needs the deterministic e2e seed fixtures')

  test('renders story, values, languages and both timelines in English', async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/en/about', { timeout: 90_000 })

    // Seeded story (two paragraphs) and the profile-driven blocks.
    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('I build the whole thing')
    await expect(page.locator('main:visible')).toContainText('E2E fixture story, first paragraph.')
    await expect(page.locator('main:visible')).toContainText('Second paragraph of the fixture story.')
    await expect(page.locator('main:visible')).toContainText('Clarity')
    await expect(
      page.locator('[aria-labelledby="languages-heading"] li').filter({ hasText: 'Arabic' }),
    ).toContainText('Native')

    // Experience + education timelines from the seeded entries.
    await expect(page.locator('main:visible')).toContainText('Nile Digital Studio (e2e fixture)')
    await expect(page.locator('main:visible')).toContainText('2024 – Present')
    await expect(page.locator('main:visible')).toContainText('Cairo University (e2e fixture)')
    await expect(page.locator('main:visible')).toContainText('BSc Computer Science')

    // Draft timeline entry never appears (FR-018).
    await expect(page.locator('main:visible')).not.toContainText('Draft secret role')
  })

  test('renders the Arabic About RTL with localized content', async ({ page }) => {
    await page.goto('/ar/about', { timeout: 90_000 })

    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('ببني الموقع من أوله لآخره')
    await expect(page.locator('main:visible')).toContainText('الوضوح')
    await expect(
      page.locator('[aria-labelledby="languages-heading"] li').filter({ hasText: 'العربية' }),
    ).toContainText('اللغة الأم')
    await expect(page.locator('main:visible')).toContainText('استوديو النيل الرقمي')
    await expect(page.locator('main:visible')).toContainText('جامعة القاهرة')
    await expect(page.locator('main:visible')).not.toContainText('Draft secret role')
  })
})

// ---------------------------------------------------------------------------
// 2. Services (FR-011) + the Home services strip (T048): bilingual optional
//    starting price, honest omission when blank (Q2), stepNumber ordering,
//    only featuredOnServices FAQs.
// ---------------------------------------------------------------------------
test.describe('Services page and Home strip', () => {
  test.skip(!AGAINST_SEED, 'needs the deterministic e2e seed fixtures')

  test('shows the starting price on one offer and hides it cleanly on the other', async ({
    page,
  }) => {
    await page.goto('/en/services', { timeout: 90_000 })

    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('Services')

    // svc-alpha ships a bilingual starting price (rendered as an LTR run).
    const alpha = page.locator('main:visible article', { hasText: 'Landing page in two weeks' })
    await expect(alpha).toBeVisible()
    await expect(alpha).toContainText('Starting at $500')
    await expect(alpha).toContainText('2–4 weeks')

    // svc-beta has NO starting price: nothing renders — no "$0", no "TBD".
    const beta = page.locator('main:visible article', { hasText: 'Ongoing site care' })
    await expect(beta).toBeVisible()
    await expect(beta).not.toContainText('Starting at')
    await expect(beta).toContainText('Ongoing, monthly')
  })

  test('orders the process steps by step number', async ({
    page,
  }) => {
    await page.goto('/en/services', { timeout: 90_000 })

    // Seeded out of order (step 2 created first, with lower sortOrder): the
    // rendered order must follow stepNumber 1 → 2.
    const steps = page.locator('main:visible ol li')
    await expect(steps).toHaveCount(2)
    await expect(steps.first()).toContainText('Scope call')
    await expect(steps.first()).toContainText('1')
    await expect(steps.nth(1)).toContainText('Build in the open')
    await expect(steps.nth(1)).toContainText('2')
  })

  test('renders the Arabic Services RTL with the localized price', async ({ page }) => {
    await page.goto('/ar/services', { timeout: 90_000 })

    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('الخدمات')

    const alpha = page.locator('main:visible article', { hasText: 'صفحة هبوط في أسبوعين' })
    await expect(alpha).toBeVisible()
    await expect(alpha).toContainText('يبدأ من ١٥٬٠٠٠ جنيه')

    const beta = page.locator('main:visible article', { hasText: 'متابعة موقع مستمرة' })
    await expect(beta).not.toContainText('يبدأ من')
  })

  test('the Home services strip shows the featured offer and links to /services', async ({
    page,
  }) => {
    await page.goto('/en', { timeout: 90_000 })

    // Only svc-alpha is featuredOnHome (svc-beta and the draft are not).
    await expect(page.locator('#services .note')).toHaveCount(1)
    await expect(page.locator('#services .note')).toContainText('Landing page in two weeks')
    await expect(
      page.locator('#services a[href="/en/services"]', { hasText: 'View all services' }),
    ).toBeVisible()
  })
})

// ---------------------------------------------------------------------------
// 3. Resume (FR-012): shared timeline + skills data, skill chips pre-filter
//    /work, optional CV PDF downloads, print styles hide the site chrome.
// ---------------------------------------------------------------------------
test.describe('Resume page', () => {
  test.skip(!AGAINST_SEED, 'needs the deterministic e2e seed fixtures')

  test('renders the shared data and the optional CV PDF links', async ({ page }) => {
    await page.goto('/en/resume', { timeout: 90_000 })

    // The header block is the owner (settings), not a duplicated CV model.
    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('Adham Kishawi')
    await expect(page.locator('main:visible')).toContainText('Full-stack developer')
    await expect(page.locator('main:visible a[href^="mailto:"]')).toBeVisible()
    await expect(page.locator('main:visible a[href^="https://github.com/"]')).toBeVisible()

    // Shared summary/timeline/skills — the same seeded data as About/Home.
    await expect(page.locator('main:visible')).toContainText('E2E fixture resume summary.')
    await expect(page.locator('main:visible')).toContainText('Nile Digital Studio (e2e fixture)')
    await expect(page.locator('main:visible')).toContainText('BSc Computer Science')
    await expect(
      page.locator('main:visible a[href="/en/work?skill=nextjs"]'),
    ).toBeVisible()

    // Optional ATS PDFs render when configured; the drafts never leak.
    await expect(page.locator('main:visible a[href="/docs/e2e/adham-cv-en.pdf"]')).toBeVisible()
    await expect(page.locator('main:visible a[href="/docs/e2e/adham-cv-ar.pdf"]')).toBeVisible()
    await expect(page.locator('main:visible')).not.toContainText('Draft secret role')
  })

  test('print media hides the site chrome and screen-only blocks', async ({ page }) => {
    await page.goto('/en/resume', { timeout: 90_000 })
    await page.emulateMedia({ media: 'print' })

    // globals.css @media print: header/footer/.print-hidden disappear…
    await expect(page.locator('header')).toBeHidden()
    await expect(page.locator('footer')).toBeHidden()
    for (const hiddenBlock of await page.locator('.print-hidden').all()) {
      await expect(hiddenBlock).toBeHidden()
    }

    // …while the CV itself (name, contact) stays on the sheet.
    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('Adham Kishawi')
    await expect(page.locator('main:visible a[href^="mailto:"]')).toBeVisible()
  })
})


// ---------------------------------------------------------------------------
// 4. FAQ (FR-013): grouped by topic in the canonical order, empty topics
//    omitted, drafts excluded.
// ---------------------------------------------------------------------------
test.describe('FAQ page', () => {
  test.skip(!AGAINST_SEED, 'needs the deterministic e2e seed fixtures')

  test('groups the published entries and omits empty topics', async ({ page }) => {
    await page.goto('/en/faq', { timeout: 90_000 })

    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('FAQ')

    // Only pricing + technical have published entries; hiring, freelance and
    // general are omitted entirely (FR-021) — in the canonical order.
    const headings = page.locator('main:visible h2')
    await expect(headings).toHaveCount(2)
    await expect(headings.first()).toHaveText('Pricing')
    await expect(headings.nth(1)).toHaveText('Technical')

    await expect(
      page.locator('main:visible details summary', { hasText: 'How do you price a project?' }),
    ).toBeVisible()
    await expect(
      page.locator('main:visible details summary', { hasText: 'Which stack do you ship?' }),
    ).toBeVisible()
    await expect(page.locator('main:visible')).not.toContainText('Draft secret question')
  })

  test('renders the Arabic FAQ RTL with localized topic headings', async ({ page }) => {
    await page.goto('/ar/faq', { timeout: 90_000 })

    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('الأسئلة الشائعة')

    const headings = page.locator('main:visible h2')
    await expect(headings).toHaveCount(2)
    await expect(headings.first()).toHaveText('الأسعار')
    await expect(headings.nth(1)).toHaveText('التقني')
    await expect(page.locator('main:visible')).toContainText('بتسعّر المشروع إزاي؟')
  })
})

// ---------------------------------------------------------------------------
// 5. Privacy (FR-014): dashboard-editable disclosures, bilingual and RTL.
// ---------------------------------------------------------------------------
test.describe('Privacy page', () => {
  test.skip(!AGAINST_SEED, 'needs the deterministic e2e seed fixtures')

  test('renders lastUpdated, intro and sections in English', async ({ page }) => {
    await page.goto('/en/privacy', { timeout: 90_000 })

    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('Privacy')
    await expect(page.locator('main:visible')).toContainText('Last updated:')
    // ISO date kept as an LTR run inside the page text.
    await expect(page.locator('main:visible bdi[dir="ltr"]', { hasText: '2026-12-10' })).toBeVisible()
    await expect(page.locator('main:visible')).toContainText(
      'This fixture policy explains what this e2e site stores and why.',
    )
    await expect(page.locator('main:visible')).toContainText('What I store')
    await expect(page.locator('main:visible')).toContainText('Nothing beyond server logs.')
    await expect(page.locator('main:visible')).toContainText('Contact')
  })

  test('renders the Arabic policy RTL', async ({ page }) => {
    await page.goto('/ar/privacy', { timeout: 90_000 })

    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('الخصوصية')
    await expect(page.locator('main:visible')).toContainText('آخر تحديث')
    await expect(page.locator('main:visible bdi[dir="ltr"]', { hasText: '2026-12-10' })).toBeVisible()
    await expect(page.locator('main:visible')).toContainText('سياسة بيانات الاختبار')
    await expect(page.locator('main:visible')).toContainText('إيه اللي بخزنه')
  })
})
