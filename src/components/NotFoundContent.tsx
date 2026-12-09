'use client'

import { useTranslations } from 'next-intl'

import { Link } from '@/i18n/navigation'

// Shared 404 UI. Used by the page-not-found route (server-rendered, HTTP 404 from
// src/proxy.ts) and by not-found.tsx for notFound() calls during client navigation.
// Locale and messages come from the layout's NextIntlClientProvider.
// The <title> comes from each route's metadata, not from here.
export default function NotFoundContent() {
  const t = useTranslations('notFound')

  return (
    <>
      <main id="main" className="px-6 py-16 sm:py-24">
        <div className="mx-auto max-w-[40rem] wrap-anywhere">
          <h1 className="font-[family-name:var(--font-display)] text-balance text-3xl font-medium sm:text-4xl">
            {t('title')}
          </h1>
          <p className="mt-4 text-lg text-muted">{t('body')}</p>
          <Link
            href="/"
            className="mt-10 inline-flex min-h-11 items-center rounded-md px-4 text-lg underline-offset-4 hover:underline"
          >
            {t('backHome')}
          </Link>
        </div>
      </main>
    </>
  )
}
