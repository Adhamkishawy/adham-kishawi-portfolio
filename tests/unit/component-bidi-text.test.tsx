// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'

import BidiText from '@/components/portfolio/BidiText'

import { cleanup, renderIntl } from './helpers/render-intl'

afterEach(cleanup)

describe('BidiText', () => {
  it('isolates Latin text left-to-right inside RTL', () => {
    const { container } = renderIntl(<BidiText text="4.1s → 1.3s" className="x" />, { locale: 'ar' })
    const bdi = container.querySelector('bdi')!
    expect(bdi.getAttribute('dir')).toBe('ltr')
    expect(bdi.textContent).toBe('4.1s → 1.3s')
    expect(bdi.classList.contains('x')).toBe(true)
  })
})
