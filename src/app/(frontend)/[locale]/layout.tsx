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
