import { getTranslations } from 'next-intl/server'

import ContactLinks from '@/components/ContactLinks'
import type { PublicSiteSettings } from '@/lib/settings'

type SiteFooterProps = {
  contact: PublicSiteSettings['contact']
  social: PublicSiteSettings['social']
}

export default async function SiteFooter({ contact, social }: SiteFooterProps) {
  const t = await getTranslations('home')

  return (
    <footer className="px-4 py-8">
      <h2 className="font-[family-name:var(--font-display)] text-lg font-medium">
        {t('contactHeading')}
      </h2>
      <ContactLinks contact={contact} social={social} />
    </footer>
  )
}
