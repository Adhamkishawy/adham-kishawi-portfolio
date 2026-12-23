import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'

import NotFoundContent from '@/components/NotFoundContent'
import type { Locale } from '@/i18n/routing'

// Rewrite target for unknown URLs (src/proxy.ts, HTTP 404). Under `next dev` Next renders
// [locale]/not-found.tsx for that status; on the Worker OpenNext serves this prerendered
// page and currently answers 200 (known issue, spike-results.md), so it carries its own
// localized title and an explicit noindex that stays on after launch (a "soft 404").
type Props = { params: Promise<{ locale: Locale }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'meta' })
  const title = t('notFoundTitle')
  return {
    title,
    robots: { index: false, follow: false },
    openGraph: { title, url: undefined, images: undefined },
    twitter: { card: 'summary', title, images: undefined },
  }
}

export default async function PageNotFound({ params }: Props) {
  const { locale } = await params
  setRequestLocale(locale)
  return <NotFoundContent />
}
