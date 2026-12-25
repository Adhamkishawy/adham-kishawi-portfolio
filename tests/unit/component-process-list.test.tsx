// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import ProcessList from '@/components/portfolio/ProcessList'

import { cleanup, renderIntl } from './helpers/render-intl'

afterEach(cleanup)

describe('ProcessList', () => {
  it('renders an ordered list with decorative numbers in the digits of the page', () => {
    renderIntl(
      <ProcessList steps={[{ stepNumber: 1, title: 'Talk', description: 'D' }, { stepNumber: 2, title: 'Build', description: 'E' }]} locale="ar" />,
      { locale: 'ar' },
    )
    expect(screen.getByRole('list').tagName).toBe('OL')
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Talk', 'Build'])
    expect(screen.getByText('١').closest('[aria-hidden="true"]')).not.toBeNull()
  })

  it('renders nothing when empty', () => {
    renderIntl(<ProcessList steps={[]} locale="en" />)
    expect(screen.queryByRole('list')).toBeNull()
  })
})
