// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import ServiceCard from '@/components/portfolio/ServiceCard'
import type { PublicServiceOffer } from '@/lib/content/content-mappers'

import { cleanup, messages, renderServer } from './helpers/render-intl'

vi.mock('next-intl/server', async () => (await import('./helpers/render-intl')).nextIntlServerMock())
vi.mock('@/i18n/navigation', async () => (await import('./helpers/render-pages')).navigationMock())

afterEach(cleanup)

const service: PublicServiceOffer = {
  id: '1',
  title: 'Websites',
  idealFor: 'Studios',
  summary: 'Fast sites',
  deliverables: ['Design', 'Code'],
  startingPrice: 'EGP 10,000',
  timelineEstimate: '2–4 weeks',
  featuredOnHome: true,
}

describe('ServiceCard', () => {
  it.each(['en', 'ar'] as const)('renders the offer, its labels and its price (%s)', async (locale) => {
    const t = messages[locale].services
    const { container } = await renderServer(
      <ServiceCard service={service} locale={locale} showPrice />,
      { locale },
    )
    expect(screen.getByRole('heading', { level: 3, name: 'Websites' })).toBeTruthy()
    for (const label of [t.idealForLabel, t.deliverablesLabel]) {
      expect(screen.getByRole('heading', { level: 4, name: label })).toBeTruthy()
    }
    expect(container.textContent).toContain(`${t.timelineLabel}: 2–4 weeks`)
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(container.querySelector('[data-service-price]')!.textContent).toBe('EGP 10,000')
  })

  it.each(['en', 'ar'] as const)('leads to the form with the service already named (%s)', async (locale) => {
    await renderServer(<ServiceCard service={service} locale={locale} />, { locale })
    const link = screen.getByRole('link', { name: `${messages[locale].services.ask}: Websites` })
    const to = new URL(link.getAttribute('href')!, 'https://site.test')
    expect(to.pathname).toBe('/contact')
    expect(to.searchParams.get('intent')).toBe('freelance_project')
    expect(to.searchParams.get('message')).toContain('Websites')
  })

  it('hides the price by default and omits empty blocks', async () => {
    const { container } = await renderServer(<ServiceCard service={service} locale="en" />)
    expect(container.querySelector('[data-service-price]')).toBeNull()
    cleanup()
    const bare = { ...service, deliverables: [], startingPrice: undefined, timelineEstimate: undefined }
    const view = await renderServer(<ServiceCard service={bare} locale="en" showPrice />)
    expect(screen.queryByRole('list')).toBeNull()
    expect(view.container.textContent).not.toContain(messages.en.services.timelineLabel)
  })
})
