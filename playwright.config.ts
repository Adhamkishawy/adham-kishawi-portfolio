import { defineConfig, devices } from '@playwright/test'
import 'dotenv/config'

// Port 3000 belongs to another app on this machine — e2e always uses 3100.
// (`pnpm dashboard` also uses 3100, but never runs at the same time as e2e.)
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:3100'

// Constitution quality gate 2: both locales, a mobile viewport and reduced motion.
export default defineConfig({
  testDir: './tests/e2e',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? 'github' : 'list',
  // `next dev` compiles routes on first hit, which can take a while per project.
  timeout: 60_000,
  use: { baseURL, trace: 'on-first-retry' },
  projects: [
    { name: 'en-desktop', use: { ...devices['Desktop Chrome'], locale: 'en-US' } },
    { name: 'ar-desktop', use: { ...devices['Desktop Chrome'], locale: 'ar-EG' } },
    {
      name: 'mobile-360',
      use: { ...devices['Pixel 7'], viewport: { width: 360, height: 740 }, locale: 'en-US' },
    },
    {
      name: 'reduced-motion',
      use: { ...devices['Desktop Chrome'], locale: 'en-US', reducedMotion: 'reduce' },
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: 'pnpm dev --port 3100',
        url: baseURL,
        reuseExistingServer: true,
        timeout: 180_000,
      },
})
