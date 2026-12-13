import { expect, test } from '@playwright/test'

import { seedStoredAppearance } from './helpers/appearance'
import { formatViolations, scanSeriousViolations } from './helpers/axe'

// T074 (SC-005): axe on the public pages, both 404s and the admin login, in
// both appearances. 0 serious/critical violations allowed.
//
// Project split: en-desktop/ar-desktop scan the full page set; mobile-360 and
// reduced-motion scan the compact set (their viewport/motion dimensions are
// what matters there — the 404 and Payload-admin pages are covered by desktop).
//
// T069: the scan now covers every Feature 002 static route plus a seeded Case
// Study. Static routes ride the project baseURL (local dev on 3100, or
// E2E_BASE_URL against the deployed preview). The case-study fixture lives in
// .wrangler/e2e-state — the 3101 admin-e2e server — so it is addressed by its
// absolute origin and skipped under E2E_BASE_URL (the preview hosts no seeded
// case study).
//
// T039 (Feature 003): the populated Studio surfaces are scanned on the same
// seeded 3101 origin — StudioHero (hero-stage) + AmbientEffectsToggle on Home,
// and the populated StudioPropFrame perches across the sub-pages
// (featured-monitor, skills-shelf, process-board, timeline-calendar,
// about-photo, faq-notebook, contact-desk).

const FEATURE_002_PAGES = [
  '/en/work',
  '/ar/work',
  '/en/about',
  '/ar/about',
  '/en/services',
  '/ar/services',
  '/en/resume',
  '/ar/resume',
  '/en/faq',
  '/ar/faq',
  '/en/privacy',
  '/ar/privacy',
  '/en/contact',
  '/ar/contact',
] as const

// Local-admin mode: the deployed Worker answers 404 for /admin, so the admin login is only
// audited against the local dev server (no E2E_BASE_URL).
const DESKTOP_PAGES: readonly string[] = process.env.E2E_BASE_URL
  ? ['/en', '/ar', '/en/missing', '/ar/missing', ...FEATURE_002_PAGES]
  : ['/en', '/ar', '/en/missing', '/ar/missing', '/admin/login', ...FEATURE_002_PAGES]

// The seeded Case Study only exists in the admin-e2e fixtures on 3101.
const CASE_STUDY_ORIGIN = 'http://localhost:3101'
const CASE_STUDY_PAGES: readonly string[] = process.env.E2E_BASE_URL
  ? []
  : ['/en/work/case-beta', '/ar/work/case-beta']

// T039 (Feature 003): populated Home + prop surfaces, deterministically seeded
// only on the 3101 admin-e2e origin (the local dev D1 may be empty and the
// preview hosts no content), so they are skipped under E2E_BASE_URL. The sub
// pages are an EN slice plus the bilingual Work index: every AR twin renders
// the same components, and AR coverage of the shells already runs above.
const POPULATED_STUDIO_PAGES: readonly string[] = process.env.E2E_BASE_URL
  ? []
  : [
      '/en',
      '/ar',
      '/en/work',
      '/ar/work',
      '/en/about',
      '/ar/about',
      '/en/services',
      '/en/resume',
      '/en/faq',
      '/en/contact',
      '/ar/contact',
    ]

// Compact scans on mobile-360/reduced-motion: the home pages plus a
// representative Feature 002 slice (the filterable Work index and the
// long-form FAQ). Everything else is desktop-scanned above.
const COMPACT_PAGES: readonly string[] = [
  '/en',
  '/ar',
  '/en/work',
  '/ar/work',
  '/en/faq',
  '/ar/faq',
]

const isDesktopProject = () =>
  test.info().project.name === 'en-desktop' || test.info().project.name === 'ar-desktop'

// Payload's own admin markup is out of our control (local-admin mode, T013):
// exclusions there are listed per finding with the rule id + reason.
const ADMIN_EXCLUDES: string[] = []

// Fixture media is referenced by URL; fulfilling it with a tiny valid SVG
// keeps Chromium from reporting broken-image dimensions or 404s during the
// axe scan.
const TINY_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16"><rect width="16" height="16" fill="#666666"/></svg>'

for (const appearance of ['day', 'night'] as const) {
  for (const path of DESKTOP_PAGES) {
    test(`axe: ${path} (${appearance})`, async ({ page }) => {
      test.setTimeout(120_000) // the Payload admin compiles slowly in dev
      test.skip(
        !isDesktopProject() && !COMPACT_PAGES.includes(path),
        'non-compact pages are scanned on the desktop projects only',
      )

      // Seed data-model.md §3 VisitorPreferences.appearance before any page
      // script: the inline pre-paint script then paints the requested look
      // with no flash. (Payload's admin ignores it — still scanned as-is.)
      await page.addInitScript(seedStoredAppearance, appearance)
      // Feature 005: skip the first-visit intro veil — the scan targets the steady state.
      await page.addInitScript(() => {
        try { sessionStorage.setItem('studio-intro-seen', '1') } catch {}
      })

      await page.goto(path) // 404s intentionally return 404; the DOM is what matters

      const violations = await scanSeriousViolations(page, {
        exclude: path.startsWith('/admin') ? ADMIN_EXCLUDES : [],
      })
      expect(formatViolations(violations)).toEqual([])
    })
  }

  for (const path of CASE_STUDY_PAGES) {
    test(`axe: ${path} (${appearance}, seeded fixture)`, async ({ page }) => {
      test.skip(!isDesktopProject(), 'case-study pages are scanned on the desktop projects only')
      test.setTimeout(120_000) // the 3101 dev server compiles the route on first hit

      await page.addInitScript(seedStoredAppearance, appearance)
      // Feature 005: skip the first-visit intro veil — the scan targets the steady state.
      await page.addInitScript(() => {
        try { sessionStorage.setItem('studio-intro-seen', '1') } catch {}
      })

      await page.route('**/images/e2e/**', (route) =>
        route.fulfill({ contentType: 'image/svg+xml', body: TINY_SVG }),
      )

      await page.goto(`${CASE_STUDY_ORIGIN}${path}`)

      const violations = await scanSeriousViolations(page, { exclude: [] })
      expect(formatViolations(violations)).toEqual([])
    })
  }

  for (const path of POPULATED_STUDIO_PAGES) {
    test(`axe: ${path} (${appearance}, populated studio)`, async ({ page }) => {
      test.skip(!isDesktopProject(), 'populated pages are scanned on the desktop projects only')
      test.setTimeout(120_000) // the 3101 dev server compiles the route on first hit

      await page.addInitScript(seedStoredAppearance, appearance)
      // Feature 005: skip the first-visit intro veil — the scan targets the steady state.
      await page.addInitScript(() => {
        try { sessionStorage.setItem('studio-intro-seen', '1') } catch {}
      })

      // No page.route needed here: the populated surfaces render inline
      // StudioPropArtwork SVGs and text-only ProjectCards — fixture media
      // (/images/e2e/**) is only referenced by the Case Study detail page.
      await page.goto(`${CASE_STUDY_ORIGIN}${path}`)

      const violations = await scanSeriousViolations(page, { exclude: [] })
      expect(formatViolations(violations)).toEqual([])
    })
  }
}

/* ------------------------------------------------------------------ *
 * T017 (US2, FR-007): AA contrast on representative ACCENT elements — *
 * computed from the live DOM in both moods, complementing the axe text  *
 * scan (axe proves text pairs; this proves the accent system itself:   *
 * accent-as-text, text-on-accent, and the accent focus ring).          *
 * ------------------------------------------------------------------ */

/** WCAG relative luminance + contrast ratio for two CSS colors. Handles
 *  both serializations Chromium emits: `rgb(r, g, b)` (dev) and the
 *  wide-gamut `color(srgb r g b)` (production builds). */
function contrastRatio(fg: string, bg: string): number {
  const channel = (value: number): number => {
    const s = value / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  const lum = (color: string): number => {
    let r: number, g: number, b: number
    const rgb = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)
    const srgb = color.match(/color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/)
    if (rgb) {
      ;[r, g, b] = [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])]
    } else if (srgb) {
      ;[r, g, b] = [Number(srgb[1]), Number(srgb[2]), Number(srgb[3])].map((v) => v * 255)
    } else {
      throw new Error(`unparseable color: ${color}`)
    }
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
  }
  const [l1, l2] = [lum(fg), lum(bg)].sort((a, b) => b - a)
  return (l1 + 0.05) / (l2 + 0.05)
}

for (const appearance of ['day', 'night'] as const) {
  test(`accent contrast: nav link, primary CTA, focus ring (${appearance})`, async ({ page }) => {
    test.skip(
      !isDesktopProject(),
      'accent contrast runs on the desktop projects (en-desktop + ar-desktop)',
    )

    await page.addInitScript(seedStoredAppearance, appearance)
    await page.addInitScript(() => {
      try { sessionStorage.setItem('studio-intro-seen', '1') } catch {}
    })

    await page.goto('/en')

    const readPair = (selector: string, colorProp: 'color' | 'outline-color', bgProp: string) =>
      page.locator(selector).first().evaluate(
        (el, { colorProp, bgProp }) => {
          let node: Element | null = el
          let bg = 'rgba(0, 0, 0, 0)'
          while (node) {
            bg = getComputedStyle(node)[bgProp as keyof CSSStyleDeclaration] as string
            if (bg && bg !== 'rgba(0, 0, 0, 0)') break
            node = node.parentElement
          }
          return {
            fg: getComputedStyle(el)[colorProp as keyof CSSStyleDeclaration] as string,
            bg,
          }
        },
        { colorProp, bgProp },
      )

    // 1) Accent AS text: a nav link on the page background — ≥ 4.5:1 (AA).
    const nav = await readPair('header nav a', 'color', 'backgroundColor')
    expect(contrastRatio(nav.fg, nav.bg)).toBeGreaterThanOrEqual(4.5)

    // 2) Text ON accent: the hero's filled CTA — ≥ 4.5:1 (AA).
    const cta = await readPair('main a[href="/en/work"]', 'color', 'backgroundColor')
    expect(contrastRatio(cta.fg, cta.bg)).toBeGreaterThanOrEqual(4.5)

    // 3) Focus ring: the accent outline vs the page background — ≥ 3:1
    //    (WCAG 2.2 non-text contrast, SC 2.4.11).
    const link = page.locator('header nav a').first()
    await link.focus()
    const ring = await link.evaluate((el) => ({
      fg: getComputedStyle(el).outlineColor,
      bg: getComputedStyle(document.body).backgroundColor,
    }))
    expect(contrastRatio(ring.fg, ring.bg)).toBeGreaterThanOrEqual(3)
  })
}

// 004 T031: /contact validation error state stays accessible in both moods + locales
for (const appearance of ['day', 'night'] as const) {
  test(`axe: /contact validation error state (${appearance})`, async ({ page }) => {
    test.skip(!isDesktopProject(), 'contact form error-state scan runs on desktop projects')
    test.setTimeout(120_000)

    const locale = test.info().project.name === 'ar-desktop' ? 'ar' : 'en'
    await page.addInitScript(seedStoredAppearance, appearance)
    await page.addInitScript(() => {
      try { sessionStorage.setItem('studio-intro-seen', '1') } catch {}
    })

    await page.goto(`/${locale}/contact`)
    // Wait for Turnstile test token so submit reaches validation (not verification retry)
    await expect(async () => {
      const token = await page
        .locator('input[name="cf-turnstile-response"]')
        .first()
        .inputValue()
        .catch(() => '')
      expect(token.length).toBeGreaterThan(0)
    }).toPass({ timeout: 45_000 })

    await page.getByRole('button', { name: locale === 'ar' ? 'أرسل الرسالة' : 'Send message' }).click()
    await expect(page.locator('main form').getByRole('alert').first()).toBeVisible({ timeout: 45_000 })

    const violations = await scanSeriousViolations(page, { exclude: [] })
    expect(formatViolations(violations)).toEqual([])
  })
}
