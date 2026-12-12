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
    <footer data-perch="footer-doormat" className="mx-auto w-full max-w-[60rem] px-4 pt-8 pb-14">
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
      {/* Feature 005 (US4, contracts/coffee-footer.md): the bilingual coffee
          signature — the very last line of every page. Real localized text; the
          icon is decorative. `data-coffee-anchor` is the stable, INERT anchor
          the future mascot feature binds its "holds a cup and drinks" moment
          to: no handlers, no link semantics in v1, guaranteed single instance
          per page, ≥ 44×44 px geometry available by wrapping without layout
          change. */}
      <p
        data-coffee-anchor
        className="mt-6 inline-flex min-h-11 items-center gap-2 text-sm text-muted"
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
    </footer>
  )
}
