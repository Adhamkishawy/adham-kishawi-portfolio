// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import BookRow from '@/components/about/BookRow'
import BuildFilm from '@/components/about/BuildFilm'
import PageSpeed from '@/components/about/PageSpeed'
import { filmLine, filmPosition, filmShot } from '@/lib/build-film'

import { installBrowserFakes } from './helpers/studio-dom'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('the film of a site being made', () => {
  it('goes from the first picture to the last with the scroll, and stops at both ends', () => {
    expect(filmPosition(-1, 4)).toBe(0)
    expect(filmPosition(0.5, 4)).toBe(1.5)
    expect(filmPosition(2, 4)).toBe(3)
  })

  it('each picture stands alone for a while, then the next one soaks in over it', () => {
    expect(filmShot(0, 0).soak).toBe(1)
    expect(filmShot(0.4, 1).soak).toBe(0)
    expect(filmShot(0.7, 1).soak).toBeGreaterThan(0)
    expect(filmShot(0.7, 1).soak).toBeLessThan(1)
    expect(filmShot(1, 1)).toEqual({ soak: 1, scale: expect.closeTo(1.045, 6) })
    expect(filmShot(3, 1).scale).toBe(1)
  })

  it('reads the line of the picture that fills the view', () => {
    expect([0, 0.5, 0.7, 1, 2.9, 3].map((at) => filmLine(at, 4))).toEqual([0, 0, 1, 1, 3, 3])
  })
})

describe('BuildFilm', () => {
  const lines = ['Sketch', 'Design', 'Code', 'Launch']
  let env: ReturnType<typeof installBrowserFakes>
  let top = 0
  const film = (
    <BuildFilm lines={lines}>
      <a href="#start">Start</a>
    </BuildFilm>
  )
  const on = () => document.querySelector('.film-line[data-on]')!.textContent
  const visible = () =>
    Array.from(document.querySelectorAll<HTMLElement>('.film-shot')).map((shot) => shot.style.visibility === 'visible')
  const scrollTo = (scrolled: number) => {
    top = -scrolled * 3000
    act(() => {
      window.dispatchEvent(new Event('scroll'))
      env.step()
    })
  }

  beforeEach(() => {
    top = 0
    env = installBrowserFakes()
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
      () => ({ top, height: 3000 + window.innerHeight }) as DOMRect,
    )
  })

  it('without scripts: four pictures, each with its line, and the link', () => {
    const host = document.createElement('div')
    host.innerHTML = renderToStaticMarkup(film)
    expect(Array.from(host.querySelectorAll('li p')).map((p) => p.textContent)).toEqual(lines)
    expect(host.querySelectorAll('li img[alt=""]')).toHaveLength(4)
    expect(host.querySelector('a')!.textContent).toBe('Start')
  })

  it('follows the scroll while it is on screen', () => {
    render(film)
    expect(on()).toBe('Sketch')
    expect(visible()).toEqual([true, false, false, false])
    act(() => env.io[0].emit(true))
    scrollTo(0.25)
    expect(visible()).toEqual([true, true, false, false])
    scrollTo(1)
    expect(on()).toBe('Launch')
    expect(visible()).toEqual([false, false, false, true])
    // Off screen it stops listening.
    act(() => env.io[0].emit(false))
    scrollTo(0)
    expect(on()).toBe('Launch')
  })

  it('reduced motion: nothing moves or hides', () => {
    env.setMedia('(prefers-reduced-motion: reduce)', true)
    render(film)
    expect(env.io).toHaveLength(0)
    expect(document.querySelector<HTMLElement>('.film-shot')!.style.visibility).toBe('')
  })
})

describe('PageSpeed', () => {
  let paint: (entries: unknown[]) => void
  const disconnect = vi.fn()
  const arrive = (startTime: number) =>
    act(() => paint([{ name: 'first-contentful-paint', startTime }]))

  beforeEach(() => {
    vi.stubGlobal(
      'PerformanceObserver',
      class {
        constructor(callback: (list: unknown) => void) {
          paint = (entries) =>
            callback({ getEntriesByName: (name: string) => entries.filter((e) => (e as { name: string }).name === name) })
        }
        observe() {}
        disconnect = disconnect
      },
    )
    paint = () => {}
  })
  const landedOn = (path: string) =>
    vi
      .spyOn(performance, 'getEntriesByType')
      .mockReturnValue([{ name: new URL(path, window.location.href).href } as PerformanceEntry])

  it("says the page's own time in the visitor's language", () => {
    landedOn('/')
    const { rerender } = render(<PageSpeed template="Opened in {seconds} s" locale="en" />)
    expect(document.querySelector('.creed-proof')!.textContent!.trim()).toBe('')
    arrive(812)
    expect(screen.getByText('Opened in 0.8 s')).toBeTruthy()
    rerender(<PageSpeed template="فتحت في {seconds} ث" locale="ar" />)
    arrive(812)
    expect(document.querySelector('.creed-proof')!.textContent).toMatch(/٠٫٨/)
  })

  it('says nothing after a link from another page', () => {
    landedOn('/en/work')
    render(<PageSpeed template="Opened in {seconds} s" locale="en" />)
    arrive(812)
    expect(document.querySelector('.creed-proof')!.textContent!.trim()).toBe('')
  })
})

describe('BookRow', () => {
  it('names every book and its author, the favourite marked', () => {
    render(
      <BookRow
        books={[
          { id: '1', title: 'Refactoring', author: 'Fowler', spineColor: 'navy', favorite: true },
          { id: '2', title: 'Shape Up', author: 'Singer', spineColor: 'navy', favorite: false },
        ]}
      />,
    )
    const items = screen.getAllByRole('listitem')
    expect(items.map((item) => item.textContent)).toEqual(['Refactoring, Fowler', 'Shape Up, Singer'])
    expect(document.querySelectorAll('[data-favorite]')).toHaveLength(1)
  })
})
