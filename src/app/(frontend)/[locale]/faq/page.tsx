import type { Metadata } from 'next'

import QueryHandoff from '@/components/QueryHandoff'
import FaqView, { faqMetadata } from '@/components/pages/FaqView'

type FaqPageProps = { params: Promise<{ locale: string }> }

// Prerendered: a question (`?q=`) goes to with-query/faq (src/proxy.ts).
export async function generateMetadata({ params }: FaqPageProps): Promise<Metadata> {
  return faqMetadata((await params).locale)
}

export default async function FaqPage({ params }: FaqPageProps) {
  return (
    <>
      <QueryHandoff page="/faq" />
      <FaqView locale={(await params).locale} initialQuery="" />
    </>
  )
}
