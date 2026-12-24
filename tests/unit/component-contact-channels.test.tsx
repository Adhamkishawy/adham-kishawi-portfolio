// @vitest-environment jsdom
import { screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import ContactChannels from '@/components/contact/ContactChannels'

import { cleanup, messages, renderServer } from './helpers/render-intl'

vi.mock('next-intl/server', async () => (await import('./helpers/render-intl')).nextIntlServerMock())

afterEach(cleanup)

describe('ContactChannels', () => {
  it.each(['en', 'ar'] as const)('shows WhatsApp, mail, copy and social (%s)', async (locale) => {
    const t = messages[locale].contact.channels
    await renderServer(
      <ContactChannels
        contact={{ email: 'a@b.co', phone: '', whatsappUrl: 'https://wa.me/2?text=hi', responseTimePromise: '' }}
        social={{ github: 'https://github.com/x' }}
      />,
      { locale },
    )
    const region = screen.getByRole('region', { name: t.title })
    // WhatsApp and email each appear once: the primary buttons, never again
    // in the social list below them.
    const whatsapp = region.querySelectorAll('a[href="https://wa.me/2?text=hi"]')
    expect(whatsapp).toHaveLength(1)
    expect(whatsapp[0]!.textContent).toBe(t.whatsapp)
    expect(region.querySelectorAll('a[href="mailto:a@b.co"]')).toHaveLength(1)
    expect(within(region).getByRole('link', { name: 'a@b.co' }).getAttribute('href')).toBe('mailto:a@b.co')
    expect(within(region).getByRole('button', { name: t.copyEmail })).toBeTruthy()
    expect(within(region).getByRole('link', { name: messages[locale].contact.github })).toBeTruthy()
  })

  it('keeps phone in the list (it has no button of its own)', async () => {
    await renderServer(
      <ContactChannels
        contact={{ email: 'a@b.co', phone: '+201000000000', whatsappUrl: 'https://wa.me/2', responseTimePromise: '' }}
        social={{}}
      />,
    )
    expect(document.querySelectorAll('a[href="tel:+201000000000"]')).toHaveLength(1)
  })

  it('hides what is not configured', async () => {
    await renderServer(
      <ContactChannels contact={{ email: '', phone: '', whatsappUrl: '', responseTimePromise: '' }} social={{}} />,
    )
    expect(screen.queryByRole('link')).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
  })
})
