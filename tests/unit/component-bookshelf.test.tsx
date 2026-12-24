// @vitest-environment jsdom
import { act, fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import Bookshelf from '@/components/portfolio/Bookshelf'
import type { PublicBook } from '@/lib/content/content-mappers'

import { cleanup, renderIntl } from './helpers/render-intl'

const books: PublicBook[] = [
  { id: 'a', title: 'Alpha', author: 'Ann One', year: 2001, spineColor: 'navy', favorite: true },
  { id: 'b', title: 'Beta', author: 'Bob Two', spineColor: 'sand', favorite: false },
  { id: 'c', title: 'Gamma', author: 'Cat Three', spineColor: 'rust', favorite: false },
]
const labels = { shelf: 'Shelf', hint: 'Use arrows', favorite: 'Favourite', published: 'First published', close: 'Put back' }

/** Two rows: books a, b on the first, c on the second. */
function fakeLayout() {
  const rect = (left: number, top: number, width = 40) =>
    ({ left, top, width, height: 100, right: left + width, bottom: top + 100 }) as DOMRect
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    if (this.classList.contains('bookcase')) return rect(0, 0, 600)
    const slot = this.closest('.bookcase-slot')
    const index = slot ? [...slot.parentElement!.children].indexOf(slot) : 0
    return [rect(10, 0), rect(60, 0), rect(10, 200)][index] ?? rect(0, 0)
  })
}

beforeEach(() => {
  fakeLayout()
  vi.stubGlobal('requestAnimationFrame', (cb: () => void) => (cb(), 0))
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const mount = (isRtl = false) => renderIntl(<Bookshelf books={books} labels={labels} isRtl={isRtl} />)
const spine = (title: string) => screen.getByRole('button', { name: new RegExp(`^${title}`) })
const key = (title: string, k: string) => fireEvent.keyDown(spine(title), { key: k })
const card = () => document.querySelector('.book-card') as HTMLElement

describe('Bookshelf', () => {
  it('renders named spines with a single tab stop', () => {
    mount()
    expect(screen.getByRole('list', { name: 'Shelf' })).toBeTruthy()
    expect(screen.getByRole('button', { name: /^Alpha\s*— Ann One$/ })).toBeTruthy()
    expect(['Alpha', 'Beta', 'Gamma'].map((t) => spine(t).tabIndex)).toEqual([0, -1, -1])
    expect(spine('Alpha').getAttribute('aria-controls')).toBe(card().id)
    expect(card().hidden).toBe(true)
    expect(screen.getByText('Use arrows')).toBeTruthy()
  })

  it('takes a book out and puts it back', () => {
    mount()
    fireEvent.click(spine('Alpha'))
    expect(spine('Alpha').getAttribute('aria-expanded')).toBe('true')
    const group = screen.getByRole('group', { name: 'Alpha — Ann One' })
    expect(group.textContent).toContain('First published 2001')
    expect(group.textContent).toContain('Favourite')
    expect(group.hasAttribute('data-placed')).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Put back' }))
    expect(card().hidden).toBe(true)
    expect(document.activeElement).toBe(spine('Alpha'))
    fireEvent.click(spine('Beta'))
    expect(card().textContent).not.toContain('First published')
    expect(card().querySelector('ul')).toBeNull()
    fireEvent.click(spine('Beta'))
    expect(card().hidden).toBe(true)
  })

  it('browses by keyboard, following the open card', () => {
    mount()
    spine('Alpha').focus()
    key('Alpha', 'ArrowLeft')
    expect(document.activeElement).toBe(spine('Alpha'))
    key('Alpha', 'ArrowRight')
    expect(document.activeElement).toBe(spine('Beta'))
    expect(spine('Beta').tabIndex).toBe(0)
    key('Beta', 'ArrowDown')
    expect(document.activeElement).toBe(spine('Gamma'))
    key('Gamma', 'ArrowDown')
    expect(document.activeElement).toBe(spine('Gamma'))
    key('Gamma', 'ArrowUp')
    expect(document.activeElement).toBe(spine('Alpha'))
    key('Alpha', 'End')
    expect(document.activeElement).toBe(spine('Gamma'))
    key('Gamma', 'Home')
    key('Alpha', 'x')
    expect(document.activeElement).toBe(spine('Alpha'))
    fireEvent.click(spine('Alpha'))
    key('Alpha', 'ArrowRight')
    expect(screen.getByRole('group', { name: 'Beta — Bob Two' })).toBeTruthy()
    key('Beta', 'Escape')
    expect(card().hidden).toBe(true)
  })

  it('flips left and right in Arabic and mirrors the card position', () => {
    mount()
    fireEvent.click(spine('Beta'))
    const ltr = card().getAttribute('style')
    cleanup()
    mount(true)
    spine('Alpha').focus()
    key('Alpha', 'ArrowLeft')
    expect(document.activeElement).toBe(spine('Beta'))
    key('Beta', 'ArrowRight')
    expect(document.activeElement).toBe(spine('Alpha'))
    fireEvent.click(spine('Beta'))
    expect(card().getAttribute('style')).not.toBe(ltr)
  })

  it('closes on an outside click only', () => {
    mount()
    fireEvent.pointerDown(document.body)
    fireEvent.click(spine('Alpha'))
    fireEvent.pointerDown(card())
    fireEvent.pointerDown(spine('Beta'))
    expect(card().hidden).toBe(false)
    act(() => screen.getByRole('button', { name: 'Put back' }).focus())
    fireEvent.pointerDown(document.body)
    expect(card().hidden).toBe(true)
    expect(document.activeElement).toBe(spine('Alpha'))
  })
})
