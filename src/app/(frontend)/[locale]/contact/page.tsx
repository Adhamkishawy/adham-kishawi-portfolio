import type { Metadata } from 'next'

import ContactView, { contactMetadata } from '@/components/pages/ContactView'

type ContactPageProps = { params: Promise<{ locale: string }> }

// Prerendered: a prepared message goes to with-query/contact (src/proxy.ts).
export async function generateMetadata({ params }: ContactPageProps): Promise<Metadata> {
  return contactMetadata((await params).locale)
}

export default async function ContactPage({ params }: ContactPageProps) {
  return <ContactView locale={(await params).locale} prefill={{}} />
}
