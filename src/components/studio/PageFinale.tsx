import { getTranslations } from 'next-intl/server'

import CopyEmailButton from '@/components/contact/CopyEmailButton'
import { Link } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'

import InkWords from './InkWords'

interface PageFinaleProps {
  /** Anchor id of the section (e.g. `contact`). */
  id?: string
  heading: string
  /** The owner's own reply promise (Site settings). */
  promise?: string
  email?: string
  whatsappUrl?: string | null
  locale: Locale
}

/**
 * How a page that sells something ends: one large line, the address itself and
 * the two ways to write. Every value comes from the dashboard (constitution
 * III); whatever is not configured is simply not there.
 */
export default async function PageFinale({
  id,
  heading,
  promise,
  email,
  whatsappUrl,
  locale,
}: PageFinaleProps) {
  const [t, tChannels] = await Promise.all([
    getTranslations({ locale, namespace: 'home' }),
    getTranslations({ locale, namespace: 'contact.channels' }),
  ])
  const headingId = `${id ?? 'page'}-finale-heading`

  return (
    <section id={id} aria-labelledby={headingId} className="print-hidden">
      <h2 id={headingId} className="finale-heading max-w-[12ch]">
        <InkWords text={heading} />
      </h2>
      {promise ? <p className="mt-6 text-lg text-muted">{promise}</p> : null}
      {email ? (
        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
          <a href={`mailto:${email}`} className="finale-email">
            <bdi dir="ltr">{email}</bdi>
          </a>
          <CopyEmailButton
            email={email}
            label={tChannels('copyEmail')}
            copiedLabel={tChannels('copied')}
            variant="pill"
          />
        </div>
      ) : null}
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/contact" className="inline-flex min-h-12 items-center rounded-full bg-accent px-6 text-base font-medium text-on-accent no-underline transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.98]">
          {t('contactFormLink')}
        </Link>
        {whatsappUrl ? (
          <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center rounded-full border-[1.5px] border-ink-line/35 bg-surface px-6 text-base font-medium text-ink no-underline transition-colors duration-150 hover:border-accent hover:text-accent">
            {tChannels('whatsapp')}
          </a>
        ) : null}
      </div>
    </section>
  )
}
