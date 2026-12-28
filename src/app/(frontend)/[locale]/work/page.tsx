import type { Metadata } from 'next'

import QueryHandoff from '@/components/QueryHandoff'
import WorkView, { workMetadata } from '@/components/pages/WorkView'

type WorkPageProps = { params: Promise<{ locale: string }> }

// Prerendered: reading `searchParams` here would make every visit render on the
// Worker again. A filtered list goes to with-query/work instead (src/proxy.ts).
export async function generateMetadata({ params }: WorkPageProps): Promise<Metadata> {
  return workMetadata((await params).locale)
}

export default async function WorkPage({ params }: WorkPageProps) {
  return (
    <>
      <QueryHandoff page="/work" />
      <WorkView locale={(await params).locale} filters={{}} />
    </>
  )
}
