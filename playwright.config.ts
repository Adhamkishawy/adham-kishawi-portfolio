import { defineConfig, devices } from '@playwright/test'
import 'dotenv/config'

const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:3000'

// Constitution quality gate 2: both locales, a mobile viewport and reduced motion.
export default defineConfig({
  testDir: './tests/e2e',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? 'github' : 'list',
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
    : { command: 'pnpm dev', url: baseURL, reuseExistingServer: true, timeout: 180_000 },
})
