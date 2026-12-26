import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { notFound } from 'next/navigation'
import { NextIntlClientProvider, hasLocale } from 'next-intl'
import { getMessages, getTranslations, setRequestLocale } from 'next-intl/server'

import { routing } from '@/i18n/routing'
import AmbientSeasonLoader from '@/components/AmbientSeasonLoader'
import CompanionDockLoader from '@/components/companion/CompanionDockLoader'
import StudioMotionLoader from '@/components/studio/StudioMotionLoader'
import StudioRoomStage from '@/components/studio/StudioRoomStage'
import { appearanceScript } from '@/lib/appearance-script'
import { getPublicCompanionTourSafe } from '@/lib/content/companion-tour'
import { buildPageMetadata } from '@/lib/metadata'
import { getPublicSettingsSafe } from '@/lib/settings'
import '@/styles/globals.css'

import { preloadedFonts } from '../fonts'

type RootLayoutProps = {
  children: ReactNode
  params: Promise<{ locale: string }>
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }))
}

// One day, a safety net only: dashboard saves revalidate the cached pages on
// demand (signed POST to /api/revalidate). Must match CONTENT_CACHE_LIFE.revalidate
// (src/lib/content/shared.ts), because unstable_cache's window also caps the
// page's ISR window. Segment config must be a literal, hence the duplicate.
// A 60 s window kept every page STALE on the Worker and re-rendered it on every
// hit (see the CONTENT_CACHE_LIFE note).
export const revalidate = 86400

export async function generateMetadata({ params }: RootLayoutProps): Promise<Metadata> {
  const { locale } = await params

  if (!hasLocale(routing.locales, locale)) {
    return {}
  }

  const [s, tUnavailable] = await Promise.all([
    getPublicSettingsSafe(locale),
    getTranslations({ locale, namespace: 'unavailable' }),
  ])
  // NOTE: SITE_INDEXABLE and PUBLIC_SITE_URL are read inside buildPageMetadata.
  // SITE_INDEXABLE must be set to 'true' **for the build** at launch (and left
  // unset or 'false' before it) — it is baked into the prerendered HTML, and
  // never read per-request host. The per-host protection is the X-Robots-Tag
  // header set in src/proxy.ts (FR-025).
  return buildPageMetadata({
    locale,
    path: '/',
    // T045 (FR-022): with the data store down there is no owner data for the title,
    // so it falls back to the localized message files (which are code, not D1).
    title: s ? `${s.owner.name} — ${s.owner.role}` : tUnavailable('title'),
    description: s?.owner.intro,
  })
}

export default async function RootLayout({ children, params }: RootLayoutProps) {
  const { locale } = await params

  if (!hasLocale(routing.locales, locale)) {
    notFound()
  }

  setRequestLocale(locale)

  // Only the namespaces a client component actually renders cross the RSC
  // boundary (client-JS budget, FR-007): today that is error.tsx → 'unavailable'.
  // LanguageSwitch, LampSwitch and NotFoundContent are server components, so
  // every other namespace stays server-side. Add a namespace here only when a
  // new client component needs it.
  const CLIENT_NAMESPACES = ['unavailable', 'companion'] as const
  const [settings, messages, companionTour] = await Promise.all([
    getPublicSettingsSafe(locale),
    getMessages({ locale }),
    getPublicCompanionTourSafe(locale),
  ])
  const clientMessages = Object.fromEntries(
    CLIENT_NAMESPACES.map((namespace) => [namespace, messages[namespace]]),
  )

  return (
    <html
      lang={locale}
      // T045: without settings the document direction still matches the locale and
      // the season falls back to 'default' — the shell never depends on the database.
      dir={settings?.dir ?? (locale === 'ar' ? 'rtl' : 'ltr')}
      data-season={settings?.activeSeason ?? 'default'}
      suppressHydrationWarning
    >
      <head>
        {/* T068 (US5): set data-appearance + color-scheme on <html> before the
            first paint, so the page never flashes the wrong appearance
            (research.md §6). First script in <head>; never throws;
            data-cfasync="false" keeps Cloudflare Rocket Loader from deferring
            it. <html> keeps suppressHydrationWarning because this mutates the
            dataset and style before hydration. */}
        <script data-cfasync="false" dangerouslySetInnerHTML={{ __html: appearanceScript }} />
        {/* Only this language's faces: next/font would preload both scripts. */}
        {preloadedFonts(locale).map((href) => (
          <link key={href} rel="preload" as="font" type="font/woff2" crossOrigin="anonymous" href={href} />
        ))}
      </head>
      {/* Browser extensions (e.g. Grammarly's data-gr-* attributes) mutate <body> before
          hydration; suppressHydrationWarning is shallow so children stay strictly checked. */}
      <body suppressHydrationWarning>
        {/* T009 (US1, contracts/room-dom.md §1, amended 2026-12-12): the
            studio room spans the WHOLE PAGE — a relative wrapper around
            header/main/footer with the stage absolutely filling it, so the
            wall scrolls WITH the content and the floor meets the footer
            (research.md §2 architecture B). `body { background: var(--bg) }`
            remains the no-SVG wall fallback. Without settings (data store
            down) the season falls back like every other surface on <html>. */}
        {/* Clipped, so a section's paper wash can never lengthen the page. */}
        <div className="site-shell relative overflow-clip pb-2">
          <StudioRoomStage season={settings?.activeSeason ?? 'default'} />
          <NextIntlClientProvider messages={clientMessages}>
            {children}
            {/* Feature 007: small painted corner companion dock + branching tour;
                idle-deferred and never loaded on the critical path. */}
            <CompanionDockLoader tour={companionTour} />
          </NextIntlClientProvider>
          {/* Tells the style sheet the page has arrived to its last line, so what
              stands on the page's bottom edge can show (globals.css). */}
          <span hidden data-shell-end="" />
        </div>
        {/* T033 (US3): the seasonal particle layer for every public route —
            idle-deferred, suppressed by environment, and 'off' renders nothing.
            A pure client island: no messages cross the RSC boundary for it. */}
        <AmbientSeasonLoader
          season={settings?.activeSeason ?? 'default'}
          ambientEffects={settings?.ambientEffects ?? 'subtle'}
        />
        {/* US3 (contracts/motion-layer.md §1): the single motion runtime —
            reveals, room parallax and the data-motion-active gate. Null-render
            island; GSAP loads dynamically after idle, never on the critical
            path, and never under a static gate. */}
        <StudioMotionLoader />
      </body>
    </html>
  )
}
