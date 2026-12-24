// @vitest-environment jsdom
import { screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import SiteFooter from '@/components/SiteFooter'

import { cleanup, messages, renderServer } from './helpers/render-intl'

vi.mock('next-intl/server', async () => (await import('./helpers/render-intl')).nextIntlServerMock())
vi.mock('@/i18n/navigation', async () => (await import('./helpers/render-intl')).i18nNavigationMock())

afterEach(cleanup)

describe('SiteFooter', () => {
  it.each(['en', 'ar'] as const)('has contact icons, FAQ and privacy links (%s)', async (locale) => {
    const m = messages[locale]
    await renderServer(
      <SiteFooter
        contact={{ email: 'a@b.co', phone: '', whatsappUrl: '', responseTimePromise: '' }}
        social={{ github: 'https://github.com/x' }}
      />,
      { locale },
    )
    expect(screen.getByRole('link', { name: m.contact.email })).toBeTruthy()
    const nav = screen.getByRole('navigation', { name: m.nav.footerLabel })
    expect(within(nav).getByRole('link', { name: m.nav.faq }).getAttribute('href')).toBe('/faq')
    expect(within(nav).getByRole('link', { name: m.nav.privacy }).getAttribute('href')).toBe('/privacy')
    expect(screen.getByText(m.home.madeWithCoffee)).toBeTruthy()
  })
})
