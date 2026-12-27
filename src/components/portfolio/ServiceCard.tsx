import { getTranslations } from 'next-intl/server'

import { Link } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { visibleStartingPrice, type PublicServiceOffer } from '@/lib/content/content-mappers'

import BidiText from './BidiText'

type ServiceCardProps = {
  service: PublicServiceOffer
  locale: Locale
  /**
   * The Site settings `showServicePrices` toggle: the optional starting price
   * renders only while this is on AND the offer has one.
   */
  showPrice?: boolean
}

/**
 * T047 (US2, FR-011): one offer on the Services page. The name and how long it
 * takes hold the inline-start column; what it is, who it suits and what you
 * get run beside them (globals.css → `.ledger`), on a sheet pinned to the wall.
 */
export default async function ServiceCard({ service, locale, showPrice = false }: ServiceCardProps) {
  const t = await getTranslations({ locale, namespace: 'services' })
  const startingPrice = visibleStartingPrice(service, showPrice)
  const ask = new URLSearchParams({
    intent: 'freelance_project',
    message: t('askMessage', { service: service.title }),
  })

  return (
    <article className="paper paper-offer ledger">
      <div>
        <h3 className="ledger-heading">{service.title}</h3>
        {service.timelineEstimate ? (
          <p className="mt-3 text-muted">
            <span className="sr-only">{t('timelineLabel')}: </span>
            <BidiText text={service.timelineEstimate} />
          </p>
        ) : null}
        {startingPrice ? (
          <p data-service-price className="mt-1 text-lg font-semibold text-accent">
            <BidiText text={startingPrice} />
          </p>
        ) : null}
        {/* Straight to the form, with the first line already written. */}
        <p className="mt-6">
          <Link
            href={`/contact?${ask}`}
            className="offer-ask"
          >
            {t('ask')}
            <span className="sr-only">: {service.title}</span>
          </Link>
        </p>
      </div>

      <div className="ledger-body">
        <p className="text-pretty text-ink">{service.summary}</p>
        <div className="mt-8 grid gap-8 text-base leading-relaxed sm:grid-cols-2">
          {service.deliverables.length > 0 ? (
            <div>
              <h4 className="font-semibold text-ink">{t('deliverablesLabel')}</h4>
              <ul className="mt-2 list-disc space-y-1.5 ps-5 text-ink/85">
                {service.deliverables.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            </div>
          ) : null}
          <div>
            <h4 className="font-semibold text-ink">{t('idealForLabel')}</h4>
            <p className="mt-2 text-ink/85">{service.idealFor}</p>
          </div>
        </div>
      </div>
    </article>
  )
}
