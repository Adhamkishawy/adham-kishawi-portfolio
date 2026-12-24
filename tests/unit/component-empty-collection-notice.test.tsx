// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import EmptyCollectionNotice from '@/components/portfolio/EmptyCollectionNotice'

import { cleanup, messages, renderServer } from './helpers/render-intl'

vi.mock('next-intl/server', async () => (await import('./helpers/render-intl')).nextIntlServerMock())

afterEach(cleanup)

describe('EmptyCollectionNotice', () => {
  it.each(['en', 'ar'] as const)('has honest copy for each collection (%s)', async (locale) => {
    const t = messages[locale].emptyStates
    for (const collection of ['work', 'services', 'faq', 'resume'] as const) {
      const { container } = await renderServer(
        <EmptyCollectionNotice locale={locale} collection={collection} github="https://github.com/x" email="a@b.co" />,
        { locale },
      )
      expect(screen.getByRole('heading', { name: t[`${collection}Title`] })).toBeTruthy()
      expect(screen.getByText(t[`${collection}Body`])).toBeTruthy()
      expect(container.querySelector(`[data-empty-collection="${collection}"]`)).not.toBeNull()
      expect(screen.getByRole('link', { name: t.githubCta }).getAttribute('href')).toBe('https://github.com/x')
      expect(screen.getByRole('link', { name: t.contactCta }).getAttribute('href')).toBe('mailto:a@b.co')
      cleanup()
    }
  })

  it('omits unconfigured links and accepts extra classes', async () => {
    const { container } = await renderServer(
      <EmptyCollectionNotice locale="en" collection="resume" className="print-hidden" />,
    )
    expect(screen.queryByRole('link')).toBeNull()
    expect(container.querySelector('section')!.classList.contains('print-hidden')).toBe(true)
  })
})
