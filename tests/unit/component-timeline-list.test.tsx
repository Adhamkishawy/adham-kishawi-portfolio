// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import TimelineList from '@/components/portfolio/TimelineList'

import { cleanup, renderIntl } from './helpers/render-intl'

afterEach(cleanup)

const base = { entryType: 'experience' as const, title: 'Dev', timeframe: '2024 – Present' }

describe('TimelineList', () => {
  it('renders entries and hides blank optional fields', () => {
    const { container } = renderIntl(
      <TimelineList
        entries={[
          { ...base, id: '1', organization: 'Acme', location: 'Cairo', highlights: ['Shipped'] },
          { ...base, id: '2', organization: 'Beta', highlights: [] },
        ]}
      />,
    )
    expect(screen.getByText('Cairo')).toBeTruthy()
    expect(screen.getByText('Shipped')).toBeTruthy()
    expect(container.querySelectorAll('bdi[dir="ltr"]')).toHaveLength(2)
    expect(container.querySelectorAll('ul')).toHaveLength(1)
  })

  it('renders nothing when empty', () => {
    renderIntl(<TimelineList entries={[]} />)
    expect(screen.queryByRole('list')).toBeNull()
  })
})
