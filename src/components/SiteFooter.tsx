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
    <footer data-perch="footer-doormat" className="mx-auto w-full max-w-[60rem] px-6 pt-10 pb-8">
      <div className="studio-card flex flex-col gap-5 p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-ink/12 pb-4">
          <StudioPropArtwork slot="prop-footer-doormat" className="w-36" />
          <Link
            href="/privacy"
            className="inline-flex min-h-11 items-center text-sm font-medium underline-offset-4 hover:underline"
          >
            {tNav('privacy')}
          </Link>
        </div>
        <div className="flex flex-col gap-3">
          <p className="text-sm font-semibold text-muted">
            {t('contactHeading')}
          </p>
          <ContactLinks contact={contact} social={social} />
        </div>
        {/* Feature 005 (US4, contracts/coffee-footer.md): the bilingual coffee
            signature — the very last line of every page. */}
        <div className="border-t border-ink/10 pt-3">
          <p
            data-coffee-anchor
            className="inline-flex min-h-11 items-center gap-2 text-sm text-muted"
          >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          width="16"
          height="16"
          className="shrink-0"
        >
          {/* Steam-line coffee cup, inked with currentColor so both moods keep AA. */}
          <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
            <path d="M5 9h11v5a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5V9Z" />
            <path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16" />
            <path d="M8.5 3.5c-.8.9-.8 1.7 0 2.6M12 3.5c-.8.9-.8 1.7 0 2.6" />
          </g>
        </svg>
        <span>{t('madeWithCoffee')}</span>
          </p>
        </div>
      </div>
    </footer>
  )
}
