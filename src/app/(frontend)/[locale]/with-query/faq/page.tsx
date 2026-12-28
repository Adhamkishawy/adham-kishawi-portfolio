import type { Metadata } from 'next'

import FaqView, { faqMetadata } from '@/components/pages/FaqView'
import { readFaqQuery } from '@/lib/faq-search'

type AskedFaqPageProps = {
  params: Promise<{ locale: string }>
  /** 009 "Ask me": `?q=` comes from the companion's Ask box or a no-JS submit. */
  searchParams: Promise<{ q?: string | string[] }>
}

/** `/faq?q=…`, reached only through the rewrite in src/proxy.ts. */
export async function generateMetadata({ params }: AskedFaqPageProps): Promise<Metadata> {
  return faqMetadata((await params).locale)
}

export default async function AskedFaqPage({ params, searchParams }: AskedFaqPageProps) {
  const [{ locale }, { q }] = await Promise.all([params, searchParams])
  return <FaqView locale={locale} initialQuery={readFaqQuery(q)} />
}
