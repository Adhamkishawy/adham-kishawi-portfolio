import { getTranslations } from 'next-intl/server'

import type { Locale } from '@/i18n/routing'

/**
 * T062 (US4, FR-021 / Q5): the ONE honest empty-collection notice shared by
 * `/work`, `/services`, `/faq` and `/resume`. When a page's primary collection
 * has zero eligible published items it renders a bilingual "being prepared"
 * heading and body plus the configured GitHub and email links — never invented
 * content, never a blank shell. `data-empty-collection` gives the e2e suite a
 * stable hook; `className` lets callers add extras (the Resume page marks its
 * notice `print-hidden`).
 */
const NOTICE_MESSAGES = {
  work: { title: 'workTitle', body: 'workBody' },
  services: { title: 'servicesTitle', body: 'servicesBody' },
  faq: { title: 'faqTitle', body: 'faqBody' },
  resume: { title: 'resumeTitle', body: 'resumeBody' },
} as const

type EmptyCollectionNoticeProps = {
  locale: Locale
  collection: keyof typeof NOTICE_MESSAGES
  /** The GitHub profile URL from SiteSettings, when configured. */
  github?: string
  /** The contact email from SiteSettings, when configured. */
  email?: string
  /** Extra classes for the wrapping <section> (e.g. `print-hidden`). */
  className?: string
}

export default async function EmptyCollectionNotice({
  locale,
  collection,
  github,
  email,
  className = '',
}: EmptyCollectionNoticeProps) {
  const t = await getTranslations({ locale, namespace: 'emptyStates' })
  const keys = NOTICE_MESSAGES[collection]

  return (
    <section
      data-empty-collection={collection}
      className={`max-w-[40rem] ${className}`.trim()}
    >
      <h2 className="font-[family-name:var(--font-display)] text-2xl font-normal leading-snug text-ink">
        {t(keys.title)}
      </h2>
      <p className="mt-2 text-muted">{t(keys.body)}</p>
      <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1">
        {github ? (
          <a
            href={github}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center font-medium underline-offset-4 hover:underline"
          >
            {t('githubCta')}
          </a>
        ) : null}
        {email ? (
          <a
            href={`mailto:${email}`}
            className="inline-flex min-h-11 items-center font-medium underline-offset-4 hover:underline"
          >
            {t('contactCta')}
          </a>
        ) : null}
      </p>
    </section>
  )
}
