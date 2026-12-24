import { getTranslations } from 'next-intl/server'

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
    <section aria-labelledby="contact-channels-heading" data-reveal className="flex flex-col gap-4">
      <h2 id="contact-channels-heading" className="text-xl font-medium">
        {tChannels('title')}
      </h2>

      <div className="studio-card flex flex-col gap-3 p-5 sm:p-6">
        {contact.whatsappUrl ? (
          <a
            href={contact.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 w-fit items-center gap-2 rounded-md bg-accent px-5 font-medium text-on-accent underline-offset-4 hover:underline"
          >
            {tChannels('whatsapp')}
          </a>
        ) : null}

        {contact.email ? (
          <div className="flex flex-wrap items-center gap-3">
            <a
              href={`mailto:${contact.email}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-md border border-ink/25 px-4 text-sm underline-offset-4 hover:underline"
            >
              <bdi dir="ltr">{contact.email}</bdi>
            </a>
            <CopyEmailButton
              email={contact.email}
              label={tChannels('copyEmail')}
              copiedLabel={tChannels('copied')}
            />
          </div>
        ) : null}

        {/* WhatsApp and email already have their own buttons above. */}
        <ContactLinks contact={contact} social={social} exclude={['email', 'whatsapp']} />
      </div>

      {/* Screen-reader-visible summary keeps the section self-explanatory. */}
      <span className="sr-only">{t('listLabel')}</span>
    </section>
  )
}
