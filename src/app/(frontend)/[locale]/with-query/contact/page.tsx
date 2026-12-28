import type { Metadata } from 'next'

import ContactView, { contactMetadata, type ContactPrefill } from '@/components/pages/ContactView'

type PrefilledContactPageProps = {
  params: Promise<{ locale: string }>
  searchParams: Promise<ContactPrefill>
}

/** `/contact?message=…&intent=…`, reached only through the rewrite in src/proxy.ts. */
export async function generateMetadata({ params }: PrefilledContactPageProps): Promise<Metadata> {
  return contactMetadata((await params).locale)
}

export default async function PrefilledContactPage({ params, searchParams }: PrefilledContactPageProps) {
  const [{ locale }, prefill] = await Promise.all([params, searchParams])
  return <ContactView locale={locale} prefill={prefill} />
}
