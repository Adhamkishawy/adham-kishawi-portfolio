import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

import { Link } from '@/i18n/navigation'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('meta')

  return { title: t('notFoundTitle') }
}

export default async function NotFoundPage() {
  const t = await getTranslations('notFound')

  return (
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
  )
}
