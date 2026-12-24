// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'

import Paragraphs from '@/components/portfolio/Paragraphs'

import { cleanup, renderIntl } from './helpers/render-intl'

afterEach(cleanup)

describe('Paragraphs', () => {
  it('splits on blank lines', () => {
    const { container } = renderIntl(<Paragraphs text={'One\n\nTwo'} className="mt-4" />)
    expect([...container.querySelectorAll('p')].map((p) => p.textContent)).toEqual(['One', 'Two'])
  })

  it('renders nothing for blank text', () => {
    const { container } = renderIntl(<Paragraphs text={'  \n\n '} />)
    expect(container.querySelector('p')).toBeNull()
  })
})
