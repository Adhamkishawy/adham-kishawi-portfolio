import type { Metadata } from 'next'

import WorkView, { workMetadata } from '@/components/pages/WorkView'
import { parseWorkFilters, type WorkSearchParams } from '@/lib/work-filters'

type FilteredWorkPageProps = {
  params: Promise<{ locale: string }>
  searchParams: Promise<WorkSearchParams>
}

/** `/work?category=…&skill=…`, reached only through the rewrite in src/proxy.ts. */
export async function generateMetadata({ params }: FilteredWorkPageProps): Promise<Metadata> {
  return workMetadata((await params).locale)
}

export default async function FilteredWorkPage({ params, searchParams }: FilteredWorkPageProps) {
  const [{ locale }, query] = await Promise.all([params, searchParams])
  return <WorkView locale={locale} filters={parseWorkFilters(query)} />
}
