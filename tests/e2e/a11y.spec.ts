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
  : ['/en', '/ar', '/en/work', '/ar/work', '/en/about', '/en/services', '/en/resume', '/en/faq']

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

      // No page.route needed here: the populated surfaces render inline
      // StudioPropArtwork SVGs and text-only ProjectCards — fixture media
      // (/images/e2e/**) is only referenced by the Case Study detail page.
      await page.goto(`${CASE_STUDY_ORIGIN}${path}`)

      const violations = await scanSeriousViolations(page, { exclude: [] })
      expect(formatViolations(violations)).toEqual([])
    })
  }
}
