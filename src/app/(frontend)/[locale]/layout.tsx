import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { notFound } from 'next/navigation'
import { NextIntlClientProvider, hasLocale } from 'next-intl'
import { setRequestLocale } from 'next-intl/server'

import { routing } from '@/i18n/routing'
import { getPublicSettings } from '@/lib/settings'
import '@/styles/globals.css'

import { fontVariables } from '../fonts'

type RootLayoutProps = {
  children: ReactNode
  params: Promise<{ locale: string }>
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }))
}

export async function generateMetadata({ params }: RootLayoutProps): Promise<Metadata> {
  const { locale } = await params

  if (!hasLocale(routing.locales, locale)) {
    return {}
  }

  const s = await getPublicSettings(locale)
  const siteUrl = process.env.PUBLIC_SITE_URL?.trim()

  // NOTE: SITE_INDEXABLE must be set to 'true' **for the build** at launch (and left
  // unset or 'false' before it) — it is baked into the prerendered HTML.
  // Never read the request host here: cached HTML is shared by every host on the
  // Worker, so a host check would cache the wrong tag. The per-host protection is
  // the X-Robots-Tag header set in src/proxy.ts (FR-025).
  // The wrangler-generated env types narrow SITE_INDEXABLE to the current literal
  // ("false"); it becomes "true" at launch, so read it as a plain string.
  const indexable = String(process.env.SITE_INDEXABLE) === 'true'

  return {
    title: `${s.owner.name} — ${s.owner.role}`,
    description: s.owner.intro,
    metadataBase: siteUrl ? new URL(siteUrl) : undefined,
    alternates: {
      canonical: `/${locale}`,
      languages: {
        en: '/en',
        ar: '/ar',
        'x-default': '/en',
      },
    },
    robots: { index: indexable, follow: indexable },
  }
}

export default async function RootLayout({ children, params }: RootLayoutProps) {
  const { locale } = await params

  if (!hasLocale(routing.locales, locale)) {
    notFound()
  }

  setRequestLocale(locale)

  const settings = await getPublicSettings(locale)

  return (
    <html
      lang={locale}
      dir={settings.dir}
      data-season={settings.activeSeason}
      className={fontVariables}
      suppressHydrationWarning
    >
      <head>{/* US5 (T068): inline appearance script goes here, before first paint */}</head>
      <body>
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  )
}
