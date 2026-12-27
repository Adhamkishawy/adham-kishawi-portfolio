import { getTranslations } from 'next-intl/server'

import ContactLinks, { type ContactChannel } from '@/components/ContactLinks'
import type { PublicSiteSettings } from '@/lib/settings'

type SiteFooterProps = {
  contact: PublicSiteSettings['contact']
  social: PublicSiteSettings['social']
  /** Channels the page has just given, not repeated here. */
  exclude?: readonly ContactChannel[]
}

/**
 * Compact Centered Studio Floor Footer: rests directly on the hardwood
 * floorboards (`StudioRoomStage`) below the baseboard molding with NO card
 * chrome and NO redundant `#contact` clock/copy duplicates — keeping the brand
 * icon dock and the coffee coaster. No page links (Adham, 2026-12-26): the
 * companion leads to the FAQ, the contact form to the privacy page.
 */
export default async function SiteFooter({ contact, social, exclude }: SiteFooterProps) {
  const t = await getTranslations('home')

  return (
    <footer className="site-footer relative mx-auto w-full pt-5 pb-2 sm:pb-3">
      <div className="site-footer-stack">
        <div className="studio-footer-links">
          <ContactLinks contact={contact} social={social} exclude={exclude} iconOnly />
        </div>

        <div className="site-footer-row">
          {/* Feature 005 (US4, contracts/coffee-footer.md): inert bilingual coffee
              signature (`data-coffee-anchor`) resting on the floor band. */}
          <p
            data-coffee-anchor
            className="studio-coffee-coaster inline-flex min-h-11 items-center gap-2.5 rounded-2xl px-4 py-1 text-sm font-medium text-ink"
          >
          {/* The mug of his painted desk (scripts/prepare-mug.py). */}
          {/* eslint-disable-next-line @next/next/no-img-element -- tiny static art */}
          <img
            src="/studio/near/mug.webp"
            alt=""
            width={112}
            height={104}
            loading="lazy"
            decoding="async"
            className="h-7 w-auto shrink-0"
          />
          <span>{t('madeWithCoffee')}</span>
        </p>
        </div>
      </div>
    </footer>
  )
}
