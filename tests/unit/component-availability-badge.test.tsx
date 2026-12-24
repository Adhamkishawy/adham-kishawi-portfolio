// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import AvailabilityBadge from '@/components/portfolio/AvailabilityBadge'

import { cleanup, messages, renderServer } from './helpers/render-intl'

vi.mock('next-intl/server', async () => (await import('./helpers/render-intl')).nextIntlServerMock())

afterEach(cleanup)

describe('AvailabilityBadge', () => {
  it.each(['en', 'ar'] as const)('labels every status (%s)', async (locale) => {
    for (const status of ['available', 'limited', 'unavailable'] as const) {
      await renderServer(<AvailabilityBadge locale={locale} availability={{ status }} />, { locale })
      expect(screen.getByRole('status').textContent).toBe(messages[locale].home.availability[status])
      cleanup()
    }
  })

  it('appends the note when present', async () => {
    await renderServer(<AvailabilityBadge locale="en" availability={{ status: 'limited', note: 'From May' }} />)
    expect(screen.getByRole('status').textContent).toContain('— From May')
  })
})
