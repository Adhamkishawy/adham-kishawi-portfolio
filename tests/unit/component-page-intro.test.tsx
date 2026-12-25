// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import PageIntro from '@/components/studio/PageIntro'
import { cleanup } from './helpers/render-intl'

afterEach(cleanup)

describe('PageIntro', () => {
  it('renders the page heading and its lead', () => {
    render(<PageIntro station="monitor" title="Work" lead="What shipped and why." />)
    expect(screen.getByRole('heading', { level: 1, name: 'Work' })).toBeTruthy()
    expect(screen.getByText('What shipped and why.')).toBeTruthy()
  })

  it('paints its corner of the room as decoration only, never mirrored', () => {
    const { container } = render(<PageIntro station="board" title="Services" />)
    const vista = container.querySelector('[data-page-vista="board"]')
    expect(vista?.getAttribute('aria-hidden')).toBe('true')
    expect(vista?.getAttribute('dir')).toBe('ltr')
    for (const img of Array.from(vista?.querySelectorAll('img') ?? [])) {
      expect(img.getAttribute('alt')).toBe('')
      // Above the fold: loaded with the page, not on scroll.
      expect(img.getAttribute('loading')).toBeNull()
    }
    expect(vista?.querySelectorAll('img').length).toBeGreaterThan(0)
  })

  it('never paints Adham in: the small companion is him on inner pages', () => {
    for (const station of ['monitor', 'shelf', 'board', 'frames', 'door'] as const) {
      const { container, unmount } = render(<PageIntro station={station} title="T" />)
      expect(container.querySelector('[data-figure]'), station).toBeNull()
      unmount()
    }
  })

  it('crops on the station and shows a decorative kicker and extra content', () => {
    const { container } = render(
      <PageIntro station="door" kicker="404" title="Page not found">
        <button type="button">Home</button>
      </PageIntro>,
    )
    const vista = container.querySelector<HTMLElement>('[data-page-vista="door"]')
    expect(vista?.style.getPropertyValue('--fx')).not.toBe('')
    expect(vista?.style.getPropertyValue('--z-page')).not.toBe('')
    expect(screen.getByText('404').getAttribute('aria-hidden')).toBe('true')
    expect(screen.getByRole('button', { name: 'Home' })).toBeTruthy()
    expect(screen.queryByText('404', { selector: 'h1' })).toBeNull()
  })
})
