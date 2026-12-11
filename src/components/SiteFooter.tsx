import { getTranslations } from 'next-intl/server'

import ContactLinks from '@/components/ContactLinks'
import type { PublicSiteSettings } from '@/lib/settings'
import { Link } from '@/i18n/navigation'

type SiteFooterProps = {
  contact: PublicSiteSettings['contact']
  social: PublicSiteSettings['social']
}

// Server component: everything here renders from localized message files and
// the cached SiteSettings — zero client JS in the footer.
export default async function SiteFooter({ contact, social }: SiteFooterProps) {
  const [t, tNav] = await Promise.all([getTranslations('home'), getTranslations('nav')])

  return (
    <footer className="px-4 py-8">
      <h2 className="font-[family-name:var(--font-display)] text-lg font-medium">
        {t('contactHeading')}
      </h2>
      <ContactLinks contact={contact} social={social} />
      {/* contracts/routes.md §3: the Privacy page link sits next to the contact
          list — outside ContactLinks' <ul>, because it is a site page, not a
          contact channel. */}
      <Link
        href="/privacy"
        className="mt-2 inline-flex min-h-11 items-center text-sm underline-offset-4 hover:underline"
      >
        {tNav('privacy')}
      </Link>
    </footer>
  )
}
