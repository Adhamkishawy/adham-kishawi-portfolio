// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import ExperienceFrames from '@/components/studio/ExperienceFrames'
import ProjectMonitor from '@/components/studio/ProjectMonitor'
import ServiceBoard, { type BoardOffer } from '@/components/studio/ServiceBoard'

import en from '../../messages/en.json'
import { installBrowserFakes } from './helpers/studio-dom'

vi.mock('@/i18n/navigation', async () => (await import('./helpers/render-pages')).navigationMock())

const html = (node: React.ReactNode) => {
  const host = document.createElement('div')
  host.innerHTML = renderToStaticMarkup(node)
  return host
}

beforeEach(() => {
  installBrowserFakes({ '(prefers-reduced-motion: reduce)': true })
  HTMLElement.prototype.setPointerCapture = vi.fn()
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

describe('ServiceBoard', () => {
  const offers: BoardOffer[] = [
    { id: '1', title: 'Website', summary: 'Two languages', idealFor: 'Shops', deliverables: ['Pages', 'Dashboard'], time: '3 weeks', price: 'From $900' },
    { id: '2', title: 'Review', summary: 'Speed', idealFor: '', deliverables: [] },
  ]
  const steps = [
    { stepNumber: 1, title: 'Call', description: 'We talk' },
    { stepNumber: 2, title: 'Build', description: 'I build' },
  ]
  const board = (props = {}) => <ServiceBoard offers={offers} steps={steps} texts={en.home.board} startLabel="Start your project" allLabel="All services" {...props} />

  it('offers one action first, then the way to every service', () => {
    const { container } = render(board())
    const links = [...container.querySelectorAll('.cork-all a')]
    expect(links.map((link) => link.textContent?.trim())).toEqual(['Start your project', 'All services'])
    expect(links[0]?.getAttribute('href')).toContain('/contact')
  })

  it('without JavaScript every note leads to the services, and the steps are an ordered list', () => {
    const host = html(board())
    expect(Array.from(host.querySelectorAll('.note'), (a) => a.getAttribute('href'))).toEqual(['/services', '/services'])
    expect(Array.from(host.querySelectorAll('ol li .step-title'), (p) => p.textContent)).toEqual(['Call', 'Build'])
    expect(html(board({ steps: [] })).querySelector('[data-home-process]')).toBeNull()
  })

  it('a note unfolds with everything about it, and is pinned back with focus', () => {
    render(board())
    const note = screen.getByRole('link', { name: /Website/ })
    fireEvent.click(note)
    const dialog = screen.getByRole('dialog', { name: 'Website' })
    for (const text of ['Shops', 'Pages', 'Dashboard', '3 weeks', 'From $900']) expect(dialog.textContent).toContain(text)
    expect(within(dialog).getByRole('link', { name: en.home.board.talk }).getAttribute('href')).toBe('/contact')
    fireEvent.click(within(dialog).getByRole('button', { name: en.home.board.close }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(note)
  }, 20_000)

  it('leaves out what an offer does not have, and never invents a price', () => {
    render(board())
    fireEvent.click(screen.getByRole('link', { name: /Review/ }))
    const dialog = screen.getByRole('dialog')
    expect(dialog.querySelector('[data-service-price]')).toBeNull()
    expect(dialog.textContent).not.toContain(en.home.board.includes)
    fireEvent.click(dialog)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('keeps new-tab clicks as links', () => {
    render(board())
    const note = screen.getByRole('link', { name: /Website/ })
    note.addEventListener('click', (event) => event.preventDefault())
    fireEvent.click(note, { ctrlKey: true })
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

describe('ProjectMonitor', () => {
  const projects = ['One', 'Two', 'Three'].map((title, i) => ({
    slug: title.toLowerCase(),
    title,
    line: `Line ${title}`,
    category: 'Client work',
    year: '2026',
    cover: i === 2 ? undefined : { src: `/work/${i}.webp`, alt: `Cover ${title}` },
    metric: i === 0 ? { value: '4', label: 'languages' } : undefined,
  }))
  const monitor = (props = {}) => <ProjectMonitor projects={projects} isRtl={false} texts={en.home.monitor} all={{ href: '/work', label: 'All work (6)' }} {...props} />
  const shown = () => document.querySelector('.glass > [data-current] h3')!.textContent
  const glass = () => document.querySelector<HTMLElement>('.glass')!

  it('server markup holds every project as a named link', () => {
    const links = Array.from(html(monitor()).querySelectorAll('h3 a'))
    expect(links.map((a) => [a.getAttribute('href'), a.textContent])).toEqual([
      ['/work/one', 'One'],
      ['/work/two', 'Two'],
      ['/work/three', 'Three'],
    ])
  })

  it('names, buttons and arrow keys change it; hidden projects leave the tab order', () => {
    render(monitor())
    expect(shown()).toBe('One')
    fireEvent.click(screen.getByRole('button', { name: 'Three' }))
    expect(shown()).toBe('Three')
    expect(screen.getByRole('button', { name: 'Three' }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: en.home.monitor.next }))
    expect(shown()).toBe('One')
    fireEvent.click(screen.getByRole('button', { name: en.home.monitor.previous }))
    expect(shown()).toBe('Three')
    fireEvent.keyDown(glass(), { key: 'ArrowRight' })
    expect(shown()).toBe('One')
    fireEvent.keyDown(glass(), { key: 'x' })
    expect(shown()).toBe('One')
    expect(document.querySelectorAll('.glass > li:not([data-current])[inert]')).toHaveLength(2)
  })

  it('pulled far enough it lets go; a short pull springs back; Arabic runs the other way', () => {
    const drag = (dx: number) => {
      Object.defineProperty(glass(), 'clientWidth', { configurable: true, value: 1000 })
      for (const [type, x] of [['pointerdown', 500], ['pointermove', 500 + dx / 2], ['pointermove', 500 + dx], ['pointerup', 500 + dx]] as const)
        fireEvent(glass(), new MouseEvent(type, { bubbles: true, button: 0, clientX: x }))
    }
    const { unmount } = render(monitor())
    drag(-60)
    expect(shown()).toBe('One')
    drag(-400)
    expect(shown()).toBe('Two')
    drag(400)
    expect(shown()).toBe('One')
    unmount()
    render(monitor({ isRtl: true }))
    drag(400)
    expect(shown()).toBe('Two')
  })

  it('one project alone has no controls, but still the way to all of them', () => {
    render(monitor({ projects: projects.slice(0, 1) }))
    expect(screen.queryByRole('group')).toBeNull()
    expect(screen.getByRole('link', { name: 'All work (6)' }).getAttribute('href')).toBe('/work')
  })

  it('the camera lands on the drawn computer, not on the text', () => {
    const anchor = html(monitor()).querySelector('[data-room-anchor]')!
    expect(anchor.className).toBe('pc-shell')
    expect(anchor.getAttribute('aria-hidden')).toBe('true')
  })
})

describe('ExperienceFrames', () => {
  const show = (works: string[]) =>
    html(
      <ExperienceFrames
        heading="Experience"
        fullStoryLabel="Full story"
        worksLabel="What I do there"
        story={{ ctaLabel: 'My drawn story' }}
        entries={[
          { id: '1', title: 'Developer', organization: 'Acme', timeframe: '2025', works },
          { id: '2', title: 'Trainee', organization: 'Beta', timeframe: '2024', works: ['Learned it'] },
        ]}
      />,
    )

  it('names each role as one heading and hangs what he does now, a painting for each line', () => {
    const host = show(['Built it', 'Shipped it (NestJS and SQL)'])
    const roles = host.querySelectorAll('ol > li')
    expect(roles).toHaveLength(2)
    expect(roles[0].querySelector('h3')!.textContent).toBe('Developer, Acme')
    expect(roles[1].textContent).toContain('Learned it')
    const works = [...host.querySelectorAll('.exhibition-works > li')]
    expect(works.map((li) => li.textContent)).toEqual(['Built it', 'Shipped it (NestJS\u00a0and\u00a0SQL)'])
    expect(host.querySelector('.exhibition-works')!.getAttribute('aria-labelledby')).toBe(host.querySelector('.exhibition-there > h3')!.id)
    expect(new Set(works.map((li) => li.querySelector('img')!.getAttribute('src'))).size).toBe(2)
    for (const img of host.querySelectorAll('img')) expect(img.getAttribute('alt')).toBe('')
    expect(host.querySelector('a[href="/resume"]')!.textContent).toBe('Full story')
    expect(host.querySelector('a[href="/about#studio-story"]')!.textContent).toBe('My drawn story')
    expect(host.querySelector('section')!.dataset.roomObject).toBe('frames')
  })

  it('hangs no more lines than there are paintings, and none for a role without lines', () => {
    expect(show(['a', 'b', 'c', 'd']).querySelectorAll('.exhibition-works > li')).toHaveLength(3)
    const bare = show([])
    expect(bare.querySelector('.exhibition-works')).toBeNull()
    expect(bare.querySelector('.exhibition')!.hasAttribute('data-works')).toBe(false)
  })
})
