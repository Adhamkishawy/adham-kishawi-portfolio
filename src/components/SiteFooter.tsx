import { getTranslations } from 'next-intl/server'

import ContactLinks from '@/components/ContactLinks'
import StudioPropArtwork from '@/components/studio/StudioPropArtwork'
import type { PublicSiteSettings } from '@/lib/settings'
import { Link } from '@/i18n/navigation'

type SiteFooterProps = {
  contact: PublicSiteSettings['contact']
  social: PublicSiteSettings['social']
}

// Server component: everything here renders from localized message files and
// the cached SiteSettings — zero client JS in the footer.
//
// T026 (US2): the studio doormat accent + the canonical `footer-doormat`
// perch (present on every public route, contracts/studio-slots.md §2).
export default async function SiteFooter({ contact, social }: SiteFooterProps) {
  const [t, tNav] = await Promise.all([getTranslations('home'), getTranslations('nav')])

  return (
    <footer data-perch="footer-doormat" className="px-4 py-8">
      <StudioPropArtwork slot="prop-footer-doormat" className="mb-4 w-40" />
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
