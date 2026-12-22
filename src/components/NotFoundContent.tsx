import { getTranslations } from 'next-intl/server'

import { Link } from '@/i18n/navigation'

// Shared 404 UI. Used by the page-not-found route (server-rendered, HTTP 404 from
// src/proxy.ts) and by not-found.tsx for notFound() calls during client navigation.
// Plain content, so it is a server component: locale and messages resolve through
// the request config (i18n/request.ts reads the root [locale] param), adding no
// client JS. The <title> comes from each route's metadata, not from here.
export default async function NotFoundContent() {
  const t = await getTranslations('notFound')

  return (
    <>
      <main id="main" className="px-6 py-16 sm:py-24">
        <div className="mx-auto max-w-[40rem] wrap-anywhere">
          <div className="studio-card p-7 sm:p-9">
            <p
              aria-hidden="true"
              className="font-[family-name:var(--font-display)] text-xs font-semibold tracking-widest text-accent tabular-nums"
            >
              404
            </p>
            <h1 className="mt-2 font-[family-name:var(--font-display)] text-balance text-3xl font-medium text-ink sm:text-4xl">
              {t('title')}
            </h1>
            <p className="mt-4 text-lg text-muted">{t('body')}</p>
            <Link
              href="/"
              className="mt-8 inline-flex min-h-11 items-center rounded-full bg-accent px-5 text-sm font-semibold text-on-accent no-underline transition-opacity hover:opacity-90"
            >
              {t('backHome')}
            </Link>
          </div>
        </div>
      </main>
    </>
  )
}
