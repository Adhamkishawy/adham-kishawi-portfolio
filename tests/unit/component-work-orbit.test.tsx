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
    const link = screen.getAllByRole('link', { name: 'Three' })[0]
    link.matches = (query) => query === ':focus-visible' // reached with the keyboard
    fireEvent.focus(link)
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

  describe('with motion on', () => {
    const pass = (ms: number) => act(async () => void vi.advanceTimersByTime(ms))
    const angle = () => document.querySelector<HTMLElement>('[data-orbit-card]')!.style.getPropertyValue('--ox')
    beforeEach(() => {
      vi.useFakeTimers()
      env.setMedia('(prefers-reduced-motion: reduce)', false)
      vi.stubGlobal('requestAnimationFrame', (fn: (t: number) => void) => setTimeout(() => fn(performance.now()), 16) as unknown as number)
      vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id))
      render(ring())
    })

    it('turns by itself, all the time, only in view and only while ambient motion is on', async () => {
      const start = angle()
      await pass(8000)
      expect(angle()).toBe(start) // not in view yet
      env.io.forEach((io) => io.emit(true))
      const seen = new Set<string | null>()
      for (let i = 0; i < 40; i += 1) {
        await pass(500)
        seen.add(inFront())
      }
      expect(seen.size).toBe(4)
      document.documentElement.dataset.ambientPaused = 'true'
      await pass(3000)
      const rest = angle()
      await pass(6000)
      expect(angle()).toBe(rest)
      await act(async () => void delete document.documentElement.dataset.ambientPaused)
      await pass(3000)
      expect(angle()).not.toBe(rest)
    })

    it('waits on a project that was asked for, says its name, then turns on', async () => {
      env.io.forEach((io) => io.emit(true))
      await pass(9000)
      const name = () => document.querySelector('.orbit-now p')!
      expect(name().getAttribute('aria-live')).toBe('off')
      fireEvent.click(screen.getByRole('button', { name: 'Previous' }))
      expect(name().getAttribute('aria-live')).toBe('polite')
      await pass(2000)
      const [chosen, there] = [inFront(), angle()]
      await pass(1500)
      expect(angle()).toBe(there)
      expect(inFront()).toBe(chosen)
      await pass(9000)
      expect(angle()).not.toBe(there)
    })

    it('runs on after a throw instead of stopping dead', async () => {
      env.io.forEach((io) => io.emit(true))
      await pass(6000)
      Object.defineProperty(document.querySelector('.orbit-ring'), 'clientWidth', { value: 1000 })
      pointer('pointerdown', 500, 0)
      pointer('pointermove', 600, 30)
      pointer('pointermove', 700, 60)
      pointer('pointerup', 700, 61)
      const released = angle()
      await pass(400)
      expect(angle()).not.toBe(released)
    })
  })
})
