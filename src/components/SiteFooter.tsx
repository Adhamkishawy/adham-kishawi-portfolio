import { getLocale, getTranslations } from 'next-intl/server'

import CairoClock from '@/components/CairoClock'
import ContactLinks from '@/components/ContactLinks'
import CopyEmailButton from '@/components/contact/CopyEmailButton'
import { Link } from '@/i18n/navigation'
import type { SiteLocale } from '@/lib/locale-format'
import type { PublicSiteSettings } from '@/lib/settings'

type SiteFooterProps = {
  contact: PublicSiteSettings['contact']
  social: PublicSiteSettings['social']
}

/**
 * Compact Centered Studio Floor Footer (`Adham /grill-me` review): rests
 * directly on the staggered hardwood floorboards (`StudioRoomStage`) with NO
 * rug, NO card chrome, and NO redundant headings — centering the brand icon dock
 * and illustrated steaming coffee coaster in one tight, balanced floor band.
 */
export default async function SiteFooter({ contact, social }: SiteFooterProps) {
  const [t, tNav, tChannels, rawLocale] = await Promise.all([
    getTranslations('home'),
    getTranslations('nav'),
    getTranslations('contact.channels'),
    getLocale(),
  ])
  const locale: SiteLocale = rawLocale === 'ar' ? 'ar' : 'en'

  return (
    <footer data-perch="footer" className="relative mx-auto w-full max-w-[60rem] px-5 pt-8 pb-5 sm:px-6 sm:pt-9 sm:pb-6">
      <div className="flex flex-col items-center justify-center gap-3">
        <div className="studio-footer-links">
          <ContactLinks contact={contact} social={social} iconOnly />
        </div>

        {/* Adham's local time + a one-click copy of the email (beside the
            mail icon above, which stays the plain mailto link). */}
        <div
          data-footer-meta
          className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-sm text-muted"
        >
          <CairoClock locale={locale} label={t('localTimeLabel')} />
          {contact.email ? (
            <CopyEmailButton
              email={contact.email}
              label={tChannels('copyEmail')}
              copiedLabel={tChannels('copied')}
              variant="quiet"
            />
          ) : null}
        </div>

        {/* Secondary pages kept out of the top bar: the FAQ, and the privacy
            policy the contact form's data disclosure relies on (Feature 004). */}
        <nav aria-label={tNav('footerLabel')}>
          <ul className="flex items-center gap-5 text-sm">
            <li>
              <Link
                href="/faq"
                className="inline-flex min-h-11 items-center text-muted underline-offset-4 hover:text-ink hover:underline"
              >
                {tNav('faq')}
              </Link>
            </li>
            <li>
              <Link
                href="/privacy"
                className="inline-flex min-h-11 items-center text-muted underline-offset-4 hover:text-ink hover:underline"
              >
                {tNav('privacy')}
              </Link>
            </li>
          </ul>
        </nav>

        {/* Feature 005 (US4, contracts/coffee-footer.md): inert bilingual coffee
            signature (`data-coffee-anchor`) resting centered on the floor band. */}
        <p
          data-coffee-anchor
          className="studio-coffee-coaster inline-flex min-h-11 items-center gap-2.5 rounded-2xl px-4 py-1 text-sm font-medium text-ink"
        >
          <svg
            aria-hidden="true"
            focusable="false"
            viewBox="0 0 40 40"
            className="size-8 shrink-0 overflow-visible"
          >
            {/* Gently rising coffee steam curls */}
            <g
              className="studio-coffee-steam"
              fill="none"
              stroke="#ec6c54"
              strokeWidth="1.9"
              strokeLinecap="round"
            >
              <path d="M13 11.5c-1.2-1.8 1.2-3.4 0-5.4" opacity="0.88" />
              <path d="M18 10.5c-1.3-2 1.3-3.8 0-6" opacity="0.95" />
              <path d="M23 11.5c-1.1-1.6 1.1-3.1 0-4.9" opacity="0.85" />
            </g>
            {/* Warm wooden coaster base */}
            <ellipse
              cx="18.5"
              cy="33.5"
              rx="13.5"
              ry="3.6"
              fill="#d9b98c"
              stroke="var(--ink-line)"
              strokeWidth="1.9"
            />
            {/* Glazed ceramic mug handle */}
            <path
              d="M27.2 19.2c4.4 0 4.4 8.2-1 8.2"
              fill="none"
              stroke="var(--ink-line)"
              strokeWidth="4.4"
              strokeLinecap="round"
            />
            <path
              d="M27.2 19.2c4.4 0 4.4 8.2-1 8.2"
              fill="none"
              stroke="#fff7e8"
              strokeWidth="2"
              strokeLinecap="round"
            />
            {/* Ceramic mug body + subtle bottom shading */}
            <path
              d="M9 16.5h18.5l-1.7 13.2c-.3 2.1-2.5 3.3-7.5 3.3s-7.2-1.2-7.5-3.3Z"
              fill="#fff7e8"
              stroke="var(--ink-line)"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path
              d="M11 26.8c2.2 2.4 11.8 2.4 14 0l-.4 2.8c-.4 1.6-2.4 2.4-6.6 2.4s-6.2-.8-6.6-2.4Z"
              fill="#ebd9bd"
            />
            {/* Coffee surface + golden crema swirl */}
            <ellipse
              cx="18.25"
              cy="16.5"
              rx="9.25"
              ry="3.1"
              fill="#5a3420"
              stroke="var(--ink-line)"
              strokeWidth="1.9"
            />
            <path
              d="M14 16.3c1.6-.9 6.6-.9 8.2.2"
              fill="none"
              stroke="#c98a4b"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            {/* Gloss gleam on front of mug */}
            <path
              d="M12.6 20.4v6.2"
              fill="none"
              stroke="#ffffff"
              strokeWidth="1.8"
              strokeLinecap="round"
              opacity="0.75"
            />
          </svg>
          <span>{t('madeWithCoffee')}</span>
        </p>
      </div>
    </footer>
  )
}
