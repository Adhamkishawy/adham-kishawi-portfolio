import { defineConfig, devices } from '@playwright/test'
import 'dotenv/config'

// Port 3000 belongs to another app on this machine — e2e always uses 3100.
// (`pnpm dashboard` also uses 3100, but never runs at the same time as e2e.)
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:3100'

// The ADMIN suites (T046/T040/T051) get a SECOND dev server on 3101 with an
// ISOLATED Miniflare state dir (.wrangler/e2e-state) — never the owner's real
// .wrangler/state — seeded with a fake owner (tests/e2e/admin/seed-e2e.ts).
// PUBLIC_SITE_URL and REVALIDATE_SECRET are crossed out so a settings save can
// never POST to the live site's /api/revalidate, and PAYLOAD_REMOTE_BINDINGS is
// emptied so nothing can reach the production D1.
const adminBaseURL = process.env.E2E_ADMIN_BASE_URL ?? 'http://localhost:3101'
const adminState = '.wrangler/e2e-state'

// Why the wipe+seed lives in the webServer command (not a Playwright
// globalSetup): Playwright starts its webServers BEFORE globalSetup, so a
// globalSetup seed would race the dev server's own first-getPayload schema push
// on the same SQLite files. Chaining wipe → seed → `next dev` in one command
// keeps the two processes strictly sequential: the server only boots once the
// state dir exists and is seeded. reuseExistingServer: false then guarantees a
// fresh, freshly seeded database for every run.
const adminServerCommand = [
  `pnpm exec cross-env WRANGLER_PERSIST_PATH=${adminState} tsx tests/e2e/admin/wipe-e2e-state.ts`,
  `pnpm exec cross-env WRANGLER_PERSIST_PATH=${adminState} PAYLOAD_REMOTE_BINDINGS= payload run tests/e2e/admin/seed-e2e.ts`,
  `pnpm exec cross-env WRANGLER_PERSIST_PATH=${adminState} DASHBOARD_ENABLED=true PUBLIC_SITE_URL= REVALIDATE_SECRET= PAYLOAD_REMOTE_BINDINGS= E2E_ADMIN_DIST=1 E2E_NO_DEV_INDICATOR=1 TURNSTILE_SITE_KEY=1x00000000000000000000AA TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA RATE_LIMIT_SALT=e2e-rate-limit-salt NODE_OPTIONS=--no-deprecation next dev --port 3101`,
].join(' && ')

// Admin specs match this pattern; the four public projects ignore it.
const adminTestMatch = /admin\/.*\.spec\.ts/

// The preview run faces the REAL Turnstile widget (no always-pass test key).
// Cloudflare challenges headless browsers and `navigator.webdriver` (which
// `--enable-automation` sets), so only that run switches to a headed browser
// without the automation flag — a normal visitor's conditions. Local runs keep
// the headless default and the deterministic test key.
const isPreviewRun = Boolean(process.env.E2E_BASE_URL)

// Constitution quality gate 2: both locales, a mobile viewport and reduced motion.
export default defineConfig({
  testDir: './tests/e2e',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? 'github' : 'list',
  // `next dev` compiles routes on first hit, which can take a while per project.
  timeout: 60_000,
  use: {
    baseURL,
    trace: 'on-first-retry',
    ...(isPreviewRun
      ? {
          headless: false,
          launchOptions: {
            ignoreDefaultArgs: ['--enable-automation'],
            args: ['--disable-blink-features=AutomationControlled'],
          },
        }
      : {}),
  },
  projects: [
    {
      name: 'en-desktop',
      use: { ...devices['Desktop Chrome'], locale: 'en-US' },
      testIgnore: adminTestMatch,
    },
    {
      name: 'ar-desktop',
      use: { ...devices['Desktop Chrome'], locale: 'ar-EG' },
      testIgnore: adminTestMatch,
    },
    {
      name: 'mobile-360',
      use: { ...devices['Pixel 7'], viewport: { width: 360, height: 740 }, locale: 'en-US' },
      testIgnore: adminTestMatch,
    },
    {
      name: 'reduced-motion',
      use: { ...devices['Desktop Chrome'], locale: 'en-US', reducedMotion: 'reduce' },
      testIgnore: adminTestMatch,
    },
    // T046/T040/T051: the dashboard suites run against the isolated admin server
    // (3101). One worker only — they share a single fake owner, and T051's
    // lockout test must run last (serial) and reset the lock in afterAll.
    {
      name: 'admin-en',
      testMatch: adminTestMatch,
      workers: 1,
      use: { ...devices['Desktop Chrome'], locale: 'en-US', baseURL: adminBaseURL },
    },
    {
      name: 'admin-ar',
      testMatch: adminTestMatch,
      workers: 1,
      use: { ...devices['Desktop Chrome'], locale: 'ar-EG', baseURL: adminBaseURL },
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : [
        {
          // Cloudflare's official always-pass Turnstile test keys (public dummy
          // values — note the SECRET is 35 chars, the site key 22) keep the
          // contact-form challenge deterministic in e2e; the preview run uses
          // the real keys from the deployed env instead.
          command:
            'pnpm exec cross-env TURNSTILE_SITE_KEY=1x00000000000000000000AA TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA RATE_LIMIT_SALT=e2e-rate-limit-salt CONTACT_RATE_LIMIT_MAX=100 ASK_RATE_LIMIT_MAX=500 E2E_NO_DEV_INDICATOR=1 pnpm dev --port 3100',
          url: baseURL,
          reuseExistingServer: true,
          timeout: 300_000,
        },
        // E2E_PUBLIC_ONLY=1 skips the admin server for runs that select only the
        // public projects: one dev server instead of two on a low-memory machine.
        ...(process.env.E2E_PUBLIC_ONLY
          ? []
          : [
              {
                command: adminServerCommand,
                url: adminBaseURL,
                // Always boot a fresh, freshly seeded server (see the comment above).
                reuseExistingServer: false,
                // 004: the wipe→seed→boot chain boots Payload + Miniflare and can
                // exceed 5 minutes on this shared machine while another feature's
                // builds run alongside (observed 2026-12-12).
                timeout: 600_000,
              },
            ]),
      ],
})
