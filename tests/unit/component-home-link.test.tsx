// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import HomeLink from '@/components/HomeLink'

vi.mock('@/i18n/navigation', () => ({
  Link: ({ prefetch, ...props }: { prefetch?: boolean | null; href: string }) => (
    <a {...props} data-prefetch={String(prefetch)} />
  ),
}))

afterEach(cleanup)

describe('HomeLink', () => {
  it.each([
    ['pointer', fireEvent.pointerEnter],
    ['keyboard', fireEvent.focus],
  ])('fetches Home only once the %s is on it', (_name, reach) => {
    render(<HomeLink className="mark">AK</HomeLink>)
    const link = screen.getByRole('link', { name: 'AK' })
    expect([link.getAttribute('href'), link.className, link.dataset.prefetch]).toEqual(['/', 'mark', 'false'])
    reach(link)
    expect(link.dataset.prefetch).toBe('null')
  })
})
