// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import HomeBookcase from '@/components/studio/HomeBookcase'
import SkillDemo from '@/components/studio/SkillDemo'
import { DEMOS, bookVolumes, skillShelves, type DemoId } from '@/lib/bookcase'

import ar from '../../messages/ar.json'
import en from '../../messages/en.json'

vi.mock('@/i18n/navigation', async () => (await import('./helpers/render-pages')).navigationMock())
// The real component, without the network step of next/dynamic.
vi.mock('next/dynamic', async () => {
  const { default: OpenBook } = await import('@/components/studio/OpenBook')
  return { default: () => OpenBook }
})

const texts = en.home.bookcase
const projects = [
  { slug: 'shop', title: 'Shop', year: '2025' },
  { slug: 'app', title: 'App', year: '2026' },
]
const shelves = skillShelves(
  [
    { slug: 'front', name: 'Frontend', skills: [{ slug: 'react', name: 'React' }, { slug: 'cobol', name: 'COBOL' }] },
    { slug: 'back', name: 'Backend', skills: [{ slug: 'sqlite', name: 'SQL' }] },
  ],
  [{ ...projects[0], skills: [{ slug: 'react', name: 'React' }] } as never],
)
const books = bookVolumes([
  { id: '1', title: 'Utopia', author: 'A. K. Tawfik', year: 2008, spineColor: 'rust', favorite: true },
  { id: '2', title: 'Safari', author: 'A. K. Tawfik', spineColor: 'teal', favorite: false },
  { id: '3', title: 'The Days', author: 'Taha Hussein', spineColor: 'navy', favorite: false },
])
const shelf = (locale: 'en' | 'ar' = 'en') => (
  <HomeBookcase shelves={shelves} books={books} projects={projects} locale={locale} texts={locale === 'ar' ? (ar.home.bookcase as typeof texts) : texts} />
)

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
    this.dispatchEvent(new Event('close'))
  }
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('HomeBookcase', () => {
  it('offers one book until the visitor has opened any', () => {
    let see: (entries: unknown[]) => void = () => {}
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: (entries: unknown[]) => void) {
          see = callback
        }
        observe() {}
        disconnect() {}
      },
    )
    const { container } = render(shelf())
    expect(container.querySelector('[data-offered]')).toBeNull()
    act(() => see([{ isIntersecting: true }]))
    const offered = container.querySelectorAll<HTMLElement>('[data-offered]')
    expect(offered).toHaveLength(1)
    fireEvent.click(offered[0])
    expect(container.querySelector('[data-offered]')).toBeNull()
  })

  it('server markup is complete: skills link to their work, books can be read, all reachable by Tab', () => {
    const host = document.createElement('div')
    host.innerHTML = renderToStaticMarkup(shelf('ar'))
    expect(host.querySelector('a.volume')!.getAttribute('href')).toBe('/ar/work?skill=react')
    expect(host.textContent).toContain('A. K. Tawfik')
    for (const spine of host.querySelectorAll('.volume')) expect(spine.getAttribute('tabindex')).toBe('0')
  })

  it('is one tab stop; arrows follow the reading direction, Home and End go to the ends', () => {
    const { unmount } = render(shelf())
    const spines = () => Array.from(document.querySelectorAll<HTMLElement>('.volume'))
    expect(spines().filter((s) => s.tabIndex === 0)).toHaveLength(1)
    spines()[0].focus()
    fireEvent.keyDown(spines()[0], { key: 'ArrowRight' })
    expect(document.activeElement).toBe(spines()[1])
    fireEvent.keyDown(spines()[1], { key: 'End' })
    expect(document.activeElement).toBe(spines()[5])
    fireEvent.keyDown(spines()[5], { key: 'Home' })
    expect(document.activeElement).toBe(spines()[0])
    fireEvent.keyDown(spines()[0], { key: 'x' })
    expect(document.activeElement).toBe(spines()[0])
    unmount()

    render(shelf('ar'))
    spines()[0].focus()
    fireEvent.keyDown(spines()[0], { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(spines()[1])
  })

  it('up and down go to the nearest book on the next shelf', () => {
    render(shelf())
    const spines = Array.from(document.querySelectorAll<HTMLElement>('.volume'))
    spines.forEach((spine, i) => {
      spine.getBoundingClientRect = () =>
        // The third one is pulled forward: a little lower, still on the first shelf.
        ({ left: (i % 3) * 50, width: 40, height: 90, bottom: (i < 3 ? 100 : 300) + (i === 2 ? 8 : 0) }) as DOMRect
    })
    spines[1].focus()
    fireEvent.keyDown(spines[1], { key: 'ArrowDown' })
    expect(document.activeElement).toBe(spines[4])
    fireEvent.keyDown(spines[4], { key: 'ArrowUp' })
    expect(document.activeElement).toBe(spines[1])
    fireEvent.keyDown(spines[1], { key: 'ArrowUp' })
    expect(document.activeElement).toBe(spines[1])
    spines[2].focus()
    fireEvent.keyDown(spines[2], { key: 'ArrowDown' })
    expect(document.activeElement).toBe(spines[5])
  })

  it('a skill book opens with the work and its pop-up, and focus comes back to it', async () => {
    render(shelf())
    const spine = screen.getByRole('link', { name: 'React' })
    fireEvent.click(spine)
    const dialog = screen.getByRole('dialog', { name: 'React' })
    expect(within(dialog).getByRole('link', { name: 'Shop' }).getAttribute('href')).toBe('/work/shop')
    expect(within(dialog).getByText(texts.demos.state.title)).toBeTruthy()
    expect(document.documentElement.dataset.bookOpen).toBe('')
    fireEvent.click(within(dialog).getByRole('button', { name: texts.close }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(document.activeElement).toBe(spine)
    expect(document.documentElement.dataset.bookOpen).toBeUndefined()
    // Accessible-name queries are slow in jsdom on a busy machine.
  }, 20_000)

  it('keeps new-tab clicks as links, and says so when a skill has no published work', () => {
    render(shelf())
    const spine = screen.getByRole('link', { name: 'COBOL' })
    spine.addEventListener('click', (event) => event.preventDefault())
    fireEvent.click(spine, { ctrlKey: true })
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(spine)
    const dialog = screen.getByRole('dialog')
    expect(dialog.textContent).toContain(texts.noWork)
    expect(dialog.textContent).toContain(texts.noDemo)
  })

  it('a real book shows its author, year and the author’s other titles; a click beside it puts it back', () => {
    render(shelf())
    fireEvent.click(screen.getByRole('button', { name: /Utopia/ }))
    let dialog = screen.getByRole('dialog', { name: 'Utopia' })
    for (const text of ['A. K. Tawfik', '2008', 'Safari', texts.favorite]) expect(dialog.textContent).toContain(text)
    fireEvent.click(dialog)
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /The Days/ }))
    dialog = screen.getByRole('dialog', { name: 'The Days' })
    expect(dialog.textContent).toContain(texts.fromShelf)
    expect(dialog.textContent).not.toContain(texts.published)
  })
})

describe('SkillDemo', () => {
  const demo = (id: DemoId) => render(<SkillDemo id={id} texts={texts} projects={projects} />).container
  const press = (name: string | RegExp) => act(() => screen.getByRole('button', { name }).click())

  it.each(Object.values(DEMOS))('%s says what it shows', (id) => {
    expect(demo(id).querySelector('h3')!.textContent).toBe(texts.demos[id].title)
  })

  it('pages: turning the paper swaps the language', async () => {
    const container = demo('pages')
    await press('العربية')
    expect(container.querySelector('.demo-flip')!.getAttribute('data-side')).toBe('ar')
    expect(container.querySelector('[lang="en"]')!.getAttribute('aria-hidden')).toBe('true')
  })

  it('state: only the pressed cup is redrawn', async () => {
    const container = demo('state')
    await act(async () => screen.getAllByRole('button')[1].click())
    expect(Array.from(container.querySelectorAll('.demo-count'), (c) => c.textContent)).toEqual(['0', '1', '0'])
    expect(container.querySelectorAll('[data-drawn]')).toHaveLength(1)
  })

  it('types: a wrong value is marked and explained', async () => {
    demo('types')
    expect(screen.getByRole('status').textContent).toBe(texts.demos.types.right)
    await press('true')
    expect(screen.getByRole('status').textContent).toBe(texts.demos.types.wrong)
  })

  it('layout and dashboard answer as you move and type', () => {
    const { container } = render(<SkillDemo id="layout" texts={texts} projects={projects} />)
    fireEvent.change(screen.getByRole('slider'), { target: { value: '90' } })
    expect((container.querySelector('.demo-screen') as HTMLElement).style.inlineSize || container.innerHTML).toContain('90%')
    cleanup()
    const live = demo('dashboard')
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'New' } })
    expect(live.querySelector('.demo-live strong')!.textContent).toBe('New')
  })

  it('server, query, edge and history', async () => {
    demo('server')
    await press(texts.demos.server.send)
    expect(screen.getByRole('status').textContent).toContain('Request 1')
    cleanup()
    const query = demo('query')
    await press('2025')
    expect(query.querySelectorAll('.demo-rows li')).toHaveLength(1)
    expect(query.textContent).toContain('WHERE year = 2025')
    cleanup()
    demo('edge')
    await press('Tokyo')
    expect(screen.getByRole('status').textContent).toContain('Tokyo')
    cleanup()
    const history = demo('history')
    await press('Layout')
    expect(history.querySelector('.demo-version')!.getAttribute('data-step')).toBe('0')
  })

  it('query says so when nothing is published', () => {
    render(<SkillDemo id="query" texts={texts} projects={[]} />)
    expect(screen.getByText(texts.demos.query.none)).toBeTruthy()
  })
})
