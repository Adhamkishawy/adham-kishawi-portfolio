// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import WorkOrbit from '@/components/portfolio/WorkOrbit'

import { installBrowserFakes } from './helpers/studio-dom'

vi.mock('@/i18n/navigation', async () => (await import('./helpers/render-pages')).navigationMock())

const items = ['One', 'Two', 'Three', 'Four'].map((title, i) => ({
  slug: title.toLowerCase(),
  title,
  cover: i === 1 ? undefined : `/work/${i}.webp`,
  category: 'Client work',
  year: '2026',
  demo: i === 3,
}))
const ring = (isRtl = false) => (
  <WorkOrbit items={items} isRtl={isRtl} labels={{ next: 'Next', previous: 'Previous', demo: 'Sample' }}>
    <h1>Work</h1>
  </WorkOrbit>
)
const inFront = () => document.querySelector('.orbit-title')!.textContent
const stage = () => document.querySelector<HTMLElement>('.orbit-stage')!

let env: ReturnType<typeof installBrowserFakes>
beforeEach(() => {
  // Reduced motion: the ring arrives at once, so the result can be read.
  env = installBrowserFakes({ '(prefers-reduced-motion: reduce)': true })
  HTMLElement.prototype.setPointerCapture = vi.fn()
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  delete document.documentElement.dataset.ambientPaused
})

const pointer = (type: string, clientX: number, at: number) => {
  const event = new MouseEvent(type, { bubbles: true, clientX, button: 0 })
  Object.defineProperty(event, 'timeStamp', { value: at })
  fireEvent(stage(), event)
}

describe('WorkOrbit', () => {
  it('server markup: every project is a named link in its place, and he is decorative', () => {
    const host = document.createElement('div')
    host.innerHTML = renderToStaticMarkup(ring())
    const links = Array.from(host.querySelectorAll('[data-orbit-card] a'))
    expect(links.map((a) => [a.getAttribute('href'), a.textContent])).toEqual(items.map((i) => [`/work/${i.slug}`, i.title]))
    expect(host.querySelector('[data-front] a')!.textContent).toBe('One')
    expect(host.querySelector('.orbit-adham')!.getAttribute('aria-hidden')).toBe('true')
    expect(host.querySelector('.orbit-stage')!.getAttribute('dir')).toBe('ltr')
  })

  it('buttons and focus turn it; sample projects say so', () => {
    render(ring())
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(inFront()).toBe('Two')
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }))
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }))
    expect(inFront()).toBe('Four')
    expect(document.querySelector('.orbit-now')!.textContent).toContain('Sample')
    fireEvent.focus(screen.getAllByRole('link', { name: 'Three' })[0])
    expect(inFront()).toBe('Three')
  })

  it('a drag turns it and rests on one project; a press without moving changes nothing', () => {
    render(ring())
    Object.defineProperty(document.querySelector('.orbit-ring'), 'clientWidth', { value: 1000 })
    pointer('pointerdown', 500, 0)
    pointer('pointermove', 503, 10)
    pointer('pointerup', 503, 20)
    expect(inFront()).toBe('One')
    pointer('pointerdown', 700, 100)
    pointer('pointermove', 400, 400)
    pointer('pointermove', 100, 700)
    pointer('pointerup', 100, 5000)
    expect(inFront()).not.toBe('One')
    expect(document.querySelectorAll('[data-front]')).toHaveLength(1)
  })

  it('shows the next project by itself only in view, with motion on, until the first touch', async () => {
    vi.useFakeTimers()
    env.setMedia('(prefers-reduced-motion: reduce)', false)
    vi.stubGlobal('requestAnimationFrame', (fn: (t: number) => void) => setTimeout(() => fn(performance.now()), 16) as unknown as number)
    vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id))
    render(ring())
    await act(async () => vi.advanceTimersByTime(8000))
    expect(inFront()).toBe('One') // not in view yet
    env.io.forEach((io) => io.emit(true))
    document.documentElement.dataset.ambientPaused = 'true'
    await act(async () => vi.advanceTimersByTime(6000))
    expect(inFront()).toBe('One')
    delete document.documentElement.dataset.ambientPaused
    await act(async () => vi.advanceTimersByTime(9000))
    expect(inFront()).not.toBe('One')
    const shown = inFront()
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }))
    await act(async () => vi.advanceTimersByTime(3000))
    const chosen = inFront()
    expect(chosen).not.toBe(shown)
    await act(async () => vi.advanceTimersByTime(20_000))
    expect(inFront()).toBe(chosen)
  })
})
