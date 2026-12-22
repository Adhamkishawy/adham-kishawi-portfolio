import { getTranslations } from 'next-intl/server'

import type { Locale } from '@/i18n/routing'
import { visibleStartingPrice, type PublicServiceOffer } from '@/lib/content/content-mappers'
import type { AmbientEffectsLevel, SeasonId } from '@/lib/seasons'

import BidiText from './BidiText'

type ServiceCardProps = {
  service: PublicServiceOffer
  locale: Locale
  season?: SeasonId
  ambientEffects?: AmbientEffectsLevel
  enableWebglFrost?: boolean
  /**
   * Heading level for the title: `h3` inside an `h2` section (Home services
   * strip, default) or `h2` directly under a page `h1` (FR-024 heading
   * hierarchy).
   */
  headingLevel?: 2 | 3
  /**
   * The Site settings `showServicePrices` toggle: the optional starting price
   * renders only while this is on AND the offer has one.
   */
  showPrice?: boolean
  /**
   * Zero-based position in the list: renders an editorial two-digit index
   * badge (01, 02, …) in the header row. Omitted cleanly when undefined.
   */
  index?: number
}

/**
 * T047 (US2, FR-011): clean open-wall service offer card — crisp studio card
 * without heavy frosted blur over readable deliverables.
 */
export default async function ServiceCard({
  service,
  locale,
  headingLevel = 3,
  showPrice = false,
  index,
}: ServiceCardProps) {
  const t = await getTranslations({ locale, namespace: 'services' })
  const startingPrice = visibleStartingPrice(service, showPrice)
  const Heading = (headingLevel === 2 ? 'h2' : 'h3') as 'h2' | 'h3'

  return (
    <article className="studio-card flex h-full flex-col gap-3.5 p-5 sm:p-6 wrap-anywhere">
      <div className="flex items-start justify-between gap-3">
        <Heading className="font-[family-name:var(--font-display)] text-pretty text-xl font-semibold text-ink">
          {service.title}
        </Heading>
        {typeof index === 'number' ? (
          <span
            aria-hidden="true"
            className="inline-flex h-8 min-w-8 shrink-0 items-center justify-center rounded-xl border border-ink-line/15 bg-bg px-2 font-[family-name:var(--font-display)] text-xs font-semibold tabular-nums text-accent"
          >
            <BidiText text={String(index + 1).padStart(2, '0')} />
          </span>
        ) : null}
      </div>

      <p className="text-[0.9375rem] leading-relaxed text-ink/90">{service.summary}</p>
      <p className="text-sm leading-relaxed text-muted">
        <span className="font-medium text-ink">{t('idealForLabel')}:</span> {service.idealFor}
      </p>

      {service.deliverables.length > 0 ? (
        <div className="border-t border-ink/10 pt-3">
          <p className="text-sm font-medium text-ink">{t('deliverablesLabel')}</p>
          <ul className="mt-1.5 list-disc space-y-1.5 ps-5 text-sm leading-relaxed text-ink/85">
            {service.deliverables.map((item, index) => (
              <li key={index}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {(service.timelineEstimate || startingPrice) ? (
        <div className="mt-auto flex flex-col gap-1 border-t border-ink/10 pt-3">
          {service.timelineEstimate ? (
            <p className="text-sm text-muted">
              <span className="font-medium text-ink">{t('timelineLabel')}:</span>{' '}
              <BidiText text={service.timelineEstimate} />
            </p>
          ) : null}
          {startingPrice ? (
            <p data-service-price className="font-semibold text-accent">
              <BidiText text={startingPrice} />
            </p>
          ) : null}
        </div>
      ) : null}
    </article>
  )
}
