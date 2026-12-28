import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import createNextIntlPlugin from 'next-intl/plugin'

import { keepColorHintOnDashboard } from './src/lib/dashboard-headers'

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts')

const nextConfig: NextConfig = {
  // `@opennextjs/cloudflare` 1.20.20 does not yet support Cache Components /
  // PPR resume streams in production Workers (postponed routes fail on the
  // Worker), so public caching uses `unstable_cache` + `revalidateTag`.
  // e2e admin suites (tests/e2e/admin): Playwright runs a SECOND `next dev` on
  // 3101 next to the public one on 3100, and Next holds one dev-server lock per
  // dist dir — so the admin server gets its own. Set only by the admin webServer
  // command in playwright.config.ts; builds and normal dev never see it.
  ...(process.env.E2E_ADMIN_DIST ? { distDir: '.next-admin-e2e' } : {}),
  // e2e only: the dev-tools badge sits in the bottom-left corner, exactly where
  // the companion's corner toggle lives in RTL, and swallows clicks there.
  // Dev error overlays still show; production never renders the badge.
  ...(process.env.E2E_NO_DEV_INDICATOR ? { devIndicators: false as const } : {}),
  // Packages with Cloudflare Workers (workerd) specific code
  // Read more: https://opennext.js.org/cloudflare/howtos/workerd
  serverExternalPackages: ['jose', 'pg-cloudflare'],

  // One worker for page data and prerendering: each one opens the same local
  // D1 file, and a second one can find it locked (SQLITE_BUSY fails the build).
  experimental: { cpus: 1 },

  webpack: (webpackConfig) => {
    webpackConfig.resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    }

    return webpackConfig
  },
}

const config: NextConfig = withPayload(withNextIntl(nextConfig), { devBundleServerPackages: false })

export default {
  ...config,
  headers: async () => keepColorHintOnDashboard((await config.headers?.()) ?? []),
} satisfies NextConfig
