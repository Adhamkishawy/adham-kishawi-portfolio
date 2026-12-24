// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import ServiceCard from '@/components/portfolio/ServiceCard'
import type { PublicServiceOffer } from '@/lib/content/content-mappers'

import { cleanup, messages, renderServer } from './helpers/render-intl'

vi.mock('next-intl/server', async () => (await import('./helpers/render-intl')).nextIntlServerMock())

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
  it.each(['en', 'ar'] as const)('renders labels, price and index (%s)', async (locale) => {
    const t = messages[locale].services
    const { container } = await renderServer(
      <ServiceCard service={service} locale={locale} showPrice index={0} />,
      { locale },
    )
    expect(screen.getByRole('heading', { level: 3, name: 'Websites' })).toBeTruthy()
    for (const label of [t.idealForLabel, t.timelineLabel]) expect(container.textContent).toContain(`${label}:`)
    expect(screen.getByText(t.deliverablesLabel)).toBeTruthy()
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(container.querySelector('[data-service-price]')!.textContent).toBe('EGP 10,000')
    expect(screen.getByText('01').closest('[aria-hidden="true"]')).not.toBeNull()
  })

  it('hides the price by default and omits empty blocks', async () => {
    const { container } = await renderServer(<ServiceCard service={service} locale="en" headingLevel={2} />)
    expect(screen.getByRole('heading', { level: 2 })).toBeTruthy()
    expect(container.querySelector('[data-service-price]')).toBeNull()
    expect(screen.queryByText('01')).toBeNull()
    cleanup()
    const bare = { ...service, deliverables: [], startingPrice: undefined, timelineEstimate: undefined }
    const view = await renderServer(<ServiceCard service={bare} locale="en" showPrice />)
    expect(screen.queryByRole('list')).toBeNull()
    expect(view.container.textContent).not.toContain(messages.en.services.timelineLabel)
  })
})
