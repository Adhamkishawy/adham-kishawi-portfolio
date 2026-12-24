// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import NotFoundContent from '@/components/NotFoundContent'

import { cleanup, messages, renderServer } from './helpers/render-intl'

vi.mock('next-intl/server', async () => (await import('./helpers/render-intl')).nextIntlServerMock())
vi.mock('@/i18n/navigation', async () => (await import('./helpers/render-intl')).i18nNavigationMock())

afterEach(cleanup)

describe('NotFoundContent', () => {
  it.each(['en', 'ar'] as const)('renders a heading and a way home (%s)', async (locale) => {
    const t = messages[locale].notFound
    await renderServer(<NotFoundContent />, { locale })
    expect(screen.getByRole('main').id).toBe('main')
    expect(screen.getByRole('heading', { level: 1, name: t.title })).toBeTruthy()
    expect(screen.getByText(t.body)).toBeTruthy()
    expect(screen.getByRole('link', { name: t.backHome }).getAttribute('href')).toBe('/')
    expect(screen.getByText('404').getAttribute('aria-hidden')).toBe('true')
  })
})
