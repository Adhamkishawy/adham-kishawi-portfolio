import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

import NotFoundContent from '@/components/NotFoundContent'

// Rendered for every 404: src/proxy.ts rewrites unknown URLs to [locale]/page-not-found
// with HTTP 404 before rendering starts, and Next renders this boundary for that status.
// (A notFound() call inside a page runs after Cache Components has sent the 200 shell,
// so it would lose the status and the server HTML.)
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('meta')
  return { title: t('notFoundTitle') }
}

export default function NotFound() {
  return <NotFoundContent />
}
