// @vitest-environment jsdom
import { fireEvent } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import ScrolledHeaderIsland from '@/components/header/ScrolledHeaderIsland'

import { cleanup, renderIntl } from './helpers/render-intl'

const scrollTo = (y: number) => {
  Object.defineProperty(window, 'scrollY', { configurable: true, value: y })
  fireEvent.scroll(window)
}

afterEach(() => {
  cleanup()
  document.querySelectorAll('header').forEach((el) => el.remove())
  scrollTo(0)
})

describe('ScrolledHeaderIsland', () => {
  it('flags the header past 16px and stops listening on unmount', () => {
    const header = document.body.appendChild(document.createElement('header'))
    const view = renderIntl(<ScrolledHeaderIsland />)
    expect(header.hasAttribute('data-scrolled')).toBe(false)
    scrollTo(17)
    expect(header.getAttribute('data-scrolled')).toBe('true')
    scrollTo(16)
    expect(header.hasAttribute('data-scrolled')).toBe(false)
    view.unmount()
    scrollTo(100)
    expect(header.hasAttribute('data-scrolled')).toBe(false)
  })

  it('does nothing without a header', () => {
    expect(() => renderIntl(<ScrolledHeaderIsland />)).not.toThrow()
  })
})
