// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import PageFinale from '@/components/studio/PageFinale'

import { cleanup, messages, renderServer } from './helpers/render-intl'

vi.mock('next-intl/server', async () => (await import('./helpers/render-intl')).nextIntlServerMock())
vi.mock('@/i18n/navigation', async () => (await import('./helpers/render-intl')).i18nNavigationMock())

afterEach(cleanup)

describe('PageFinale', () => {
  it.each(['en', 'ar'] as const)('offers the address, the form and WhatsApp (%s)', async (locale) => {
    const m = messages[locale]
    await renderServer(
      <PageFinale
        id="contact"
        heading="Want results like this?"
        promise="Within a day."
        email="a@b.co"
        whatsappUrl="https://wa.me/1"
        locale={locale}
      />,
      { locale },
    )
    const region = screen.getByRole('region', { name: 'Want results like this?' })
    expect(region.id).toBe('contact')
    expect(screen.getByText('Within a day.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'a@b.co' }).getAttribute('href')).toBe('mailto:a@b.co')
    expect(screen.getByRole('button', { name: m.contact.channels.copyEmail })).toBeTruthy()
    expect(screen.getByRole('link', { name: m.home.contactFormLink }).getAttribute('href')).toBe('/contact')
    expect(screen.getByRole('link', { name: m.contact.channels.whatsapp }).getAttribute('rel')).toBe(
      'noopener noreferrer',
    )
  })

  it('leaves out whatever the dashboard has not set, but never the form', async () => {
    await renderServer(<PageFinale heading="Hello" locale="en" />)
    expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/contact'])
    expect(screen.queryByRole('button')).toBeNull()
  })
})
