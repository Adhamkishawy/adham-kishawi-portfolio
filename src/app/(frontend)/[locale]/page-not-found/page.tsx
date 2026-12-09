import { setRequestLocale } from 'next-intl/server'

import NotFoundContent from '@/components/NotFoundContent'
import type { Locale } from '@/i18n/routing'

// Rewrite target for unknown URLs. src/proxy.ts sends it with HTTP 404, and for that
// status Next renders [locale]/not-found.tsx (title + content) instead of this page.
// The route only has to exist so the rewrite resolves inside the [locale] layout.
export default async function PageNotFound({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  return <NotFoundContent />
}
