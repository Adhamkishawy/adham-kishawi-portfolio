// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'

import FaqList from '@/components/portfolio/FaqList'

import { cleanup, renderIntl } from './helpers/render-intl'

afterEach(cleanup)

describe('FaqList', () => {
  it('renders collapsed native disclosures with paragraphs', () => {
    const { container } = renderIntl(
      <FaqList entries={[{ id: '1', topic: 'pricing' as never, question: 'Cost?', answer: 'A\n\nB', featuredOnServices: false }]} />,
    )
    const details = container.querySelector('details')!
    expect(details.open).toBe(false)
    expect(details.querySelector('summary')!.textContent).toBe('Cost?')
    expect(details.querySelectorAll('p')).toHaveLength(2)
  })

  it('renders nothing when empty', () => {
    const { container } = renderIntl(<FaqList entries={[]} />)
    expect(container.querySelector('details')).toBeNull()
  })
})
