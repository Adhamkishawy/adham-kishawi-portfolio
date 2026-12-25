import { getTranslations } from 'next-intl/server'
import { Plus } from 'lucide-react'

import BidiText from '@/components/portfolio/BidiText'
import type { Locale } from '@/i18n/routing'
import { visibleStartingPrice, type PublicServiceOffer } from '@/lib/content/content-mappers'

interface HomeServicesProps {
  services: PublicServiceOffer[]
  locale: Locale
  /** The Site settings `showServicePrices` toggle. */
  showPrice?: boolean
}

/**
 * The Home `board` station: the offers as a short list that opens on demand —
 * the name and how long it takes are always there, the rest is one tap away.
 * Native `<details name>`: one open at a time, keyboard and no-JS included.
 */
export default async function HomeServices({
  services,
  locale,
  showPrice = false,
}: HomeServicesProps) {
  const t = await getTranslations({ locale, namespace: 'services' })

  return (
    <ul className="list-none p-0">
      {services.map((service, index) => {
        const price = visibleStartingPrice(service, showPrice)
        return (
          <li key={service.id} data-reveal-item className="border-t border-ink/15 last:border-b">
            <details name="home-services" open={index === 0} className="offer group">
              <summary className="offer-summary">
                <h3 className="offer-title">{service.title}</h3>
                <Plus aria-hidden="true" className="offer-sign" />
              </summary>
              <div className="pb-7">
                <p className="max-w-[56ch] text-pretty text-base leading-relaxed text-ink/90">
                  {service.summary}
                </p>
                {service.deliverables.length > 0 ? (
                  <>
                    <p className="mt-5 text-sm font-medium text-ink">{t('deliverablesLabel')}</p>
                    <ul className="mt-2 list-disc space-y-1.5 ps-5 text-[0.9375rem] leading-relaxed text-muted">
                      {service.deliverables.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </>
                ) : null}
                {service.timelineEstimate ? (
                  <p className="mt-5 text-[0.9375rem] text-muted">
                    <span className="font-medium text-ink">{t('timelineLabel')}:</span>{' '}
                    <BidiText text={service.timelineEstimate} />
                  </p>
                ) : null}
                {price ? (
                  <p data-service-price className="mt-1 font-semibold text-accent">
                    <BidiText text={price} />
                  </p>
                ) : null}
              </div>
            </details>
          </li>
        )
      })}
    </ul>
  )
}
