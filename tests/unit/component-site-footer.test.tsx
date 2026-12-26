// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import SiteFooter from '@/components/SiteFooter'

import { cleanup, messages, renderServer } from './helpers/render-intl'

vi.mock('next-intl/server', async () => (await import('./helpers/render-intl')).nextIntlServerMock())
vi.mock('@/i18n/navigation', async () => (await import('./helpers/render-intl')).i18nNavigationMock())

afterEach(cleanup)

describe('SiteFooter', () => {
  it.each(['en', 'ar'] as const)('has contact icons and the coffee line, and no page links (%s)', async (locale) => {
    const m = messages[locale]
    await renderServer(
      <SiteFooter
        contact={{ email: 'a@b.co', phone: '', whatsappUrl: '', responseTimePromise: '' }}
        social={{ github: 'https://github.com/x' }}
      />,
      { locale },
    )
    expect(screen.getByRole('link', { name: m.contact.email })).toBeTruthy()
    expect(screen.queryByRole('navigation')).toBeNull()
    for (const link of screen.getAllByRole('link')) expect(link.getAttribute('href')).toMatch(/^(mailto:|https:)/)
    expect(screen.getByText(m.home.madeWithCoffee)).toBeTruthy()
  })
})
