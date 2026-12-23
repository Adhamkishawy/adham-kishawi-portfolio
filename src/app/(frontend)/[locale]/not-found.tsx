import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

import NotFoundContent from '@/components/NotFoundContent'

// Rendered for every 404: src/proxy.ts rewrites unknown URLs to [locale]/page-not-found
// with HTTP 404 before rendering starts, and Next renders this boundary for that status.
// (A notFound() call inside a page runs after Cache Components has sent the 200 shell,
// so it would lose the status and the server HTML.)
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('meta')
  const title = t('notFoundTitle')
  // Own share card: otherwise the layout's home OpenGraph (url /en, home
  // title) leaks onto every 404 that gets shared.
  return {
    title,
    robots: { index: false, follow: false },
    openGraph: { title, url: undefined, images: undefined },
    twitter: { card: 'summary', title, images: undefined },
  }
}

export default function NotFound() {
  return <NotFoundContent />
}
