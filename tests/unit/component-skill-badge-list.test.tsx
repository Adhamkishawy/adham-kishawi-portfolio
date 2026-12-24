// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import SkillBadgeList from '@/components/portfolio/SkillBadgeList'

import { cleanup, renderIntl } from './helpers/render-intl'

vi.mock('@/i18n/navigation', async () => (await import('./helpers/render-intl')).i18nNavigationMock())

afterEach(cleanup)

describe('SkillBadgeList', () => {
  it('lists groups with chips linking to the work filter', () => {
    renderIntl(
      <SkillBadgeList groups={[{ slug: 'fe', name: 'Frontend', skills: [{ slug: 'react', name: 'React' }] }]} />,
    )
    expect(screen.getByRole('heading', { level: 3, name: 'Frontend' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'React' }).getAttribute('href')).toBe('/work?skill=react')
  })
})
