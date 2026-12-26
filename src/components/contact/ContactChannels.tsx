import { getTranslations } from 'next-intl/server'

import InkWords from '@/components/studio/InkWords'
import CopyEmailButton from '@/components/contact/CopyEmailButton'
import ContactLinks from '@/components/ContactLinks'
import type { PublicSiteSettings } from '@/lib/settings'

type ContactChannelsProps = {
  contact: PublicSiteSettings['contact']
  social: PublicSiteSettings['social']
}

/**
 * US3 (T025, FR-009/FR-010): the always-SSR alternative channels beside the
 * form — WhatsApp deep link with the dashboard prefill, mailto + one-click
 * copy with announced feedback, and the social links. Every value comes from
 * SiteSettings (constitution III); the whole block works without JavaScript
 * (the copy button is the only enhancement).
 */
export default async function ContactChannels({ contact, social }: ContactChannelsProps) {
  const [t, tChannels] = await Promise.all([
    getTranslations('contact'),
    getTranslations('contact.channels'),
  ])

  return (
    <section aria-labelledby="contact-channels-heading">
      <h2 id="contact-channels-heading" className="ledger-heading">
        <InkWords text={tChannels('title')} />
      </h2>

      {contact.email ? (
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
          <a href={`mailto:${contact.email}`} className="finale-email">
            <bdi dir="ltr">{contact.email}</bdi>
          </a>
          <CopyEmailButton
            email={contact.email}
            label={tChannels('copyEmail')}
            copiedLabel={tChannels('copied')}
            variant="pill"
          />
        </div>
      ) : null}

      {contact.whatsappUrl ? (
        <a
          href={contact.whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-12 items-center rounded-full border-[1.5px] border-ink-line/35 bg-surface px-6 text-base font-medium text-ink no-underline transition-colors duration-150 hover:border-accent hover:text-accent mt-5"
        >
          {tChannels('whatsapp')}
        </a>
      ) : null}

      {/* WhatsApp and email already have their own places above. */}
      <div className="mt-6">
        <ContactLinks contact={contact} social={social} exclude={['email', 'whatsapp']} />
      </div>

      {/* Screen-reader-visible summary keeps the section self-explanatory. */}
      <span className="sr-only">{t('listLabel')}</span>
    </section>
  )
}
