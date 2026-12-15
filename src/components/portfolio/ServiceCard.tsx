import { getTranslations } from 'next-intl/server'

import type { Locale } from '@/i18n/routing'
import type { PublicServiceOffer } from '@/lib/content/content-mappers'

import BidiText from './BidiText'

type ServiceCardProps = {
  service: PublicServiceOffer
  locale: Locale
  /**
   * Heading level for the title: `h3` inside an `h2` section (Home services
   * strip, default) or `h2` directly under a page `h1` (FR-024 heading
   * hierarchy).
   */
  headingLevel?: 2 | 3
}

/**
 * T047 (US2, FR-011): one service offer card — title, who it is for, summary,
 * deliverables and the optional timeline / starting-price labels. Honest
 * omission (Q2, FR-021): a blank `startingPrice` or `timelineEstimate` renders
 * nothing at all — never `$0`, never `TBD`. Present values render through
 * `<BidiText>` so prices like "Starting at $500" keep their reading order
 * inside Arabic prose (FR-023).
 */
export default async function ServiceCard({
  service,
  locale,
  headingLevel = 3,
}: ServiceCardProps) {
  const t = await getTranslations({ locale, namespace: 'services' })
  const Heading = (headingLevel === 2 ? 'h2' : 'h3') as 'h2' | 'h3'

  return (
    <article className="studio-card flex h-full flex-col gap-3.5 p-5 sm:p-6 wrap-anywhere">
      <Heading className="font-[family-name:var(--font-display)] text-pretty text-xl font-medium">
        {service.title}
      </Heading>
      <p className="text-[0.9375rem] leading-relaxed">{service.summary}</p>
      <p className="text-sm leading-relaxed text-muted">
        <span className="font-medium text-ink">{t('idealForLabel')}:</span> {service.idealFor}
      </p>

      {service.deliverables.length > 0 ? (
        <div className="border-t border-ink/10 pt-3">
          <p className="text-sm font-medium">{t('deliverablesLabel')}</p>
          <ul className="mt-1.5 list-disc space-y-1.5 ps-5 text-sm leading-relaxed text-ink/90">
            {service.deliverables.map((item, index) => (
              <li key={index}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {(service.timelineEstimate || service.startingPrice) ? (
        <div className="mt-auto flex flex-col gap-1.5 border-t border-ink/10 pt-3">
          {service.timelineEstimate ? (
            <p className="text-sm text-muted">
              <span className="font-medium text-ink">{t('timelineLabel')}:</span>{' '}
              <BidiText text={service.timelineEstimate} />
            </p>
          ) : null}
          {service.startingPrice ? (
            <p className="font-medium text-accent">
              <BidiText text={service.startingPrice} />
            </p>
          ) : null}
        </div>
      ) : null}
    </article>
  )
}
