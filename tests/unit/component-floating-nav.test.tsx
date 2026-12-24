// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  FloatingDesktopNav,
  FloatingMobileDrawer,
  FloatingMobileMenuButton,
  FloatingNavProvider,
  NavLinkIcon,
  type FloatingNavLinkItem,
} from '@/components/header/FloatingNavClient'

import { cleanup, renderIntl, stubMatchMedia } from './helpers/render-intl'

const annotations = vi.hoisted(() => ({ calls: [] as { type: string; remove: () => void }[] }))

vi.mock('@/i18n/navigation', async () => (await import('./helpers/render-intl')).i18nNavigationMock())
vi.mock('rough-notation', () => ({
  annotate: (_el: Element, config: { type: string }) => {
    const annotation = { type: config.type, show: vi.fn(), remove: vi.fn() }
    annotations.calls.push(annotation)
    return annotation
  },
}))

const items: FloatingNavLinkItem[] = [
  { href: '/work', label: 'Work', icon: 'work' },
  { href: '/about', label: 'About', icon: 'about' },
  { href: '/services', label: 'Services', icon: 'services' },
  { href: '/resume', label: 'Resume', icon: 'resume' },
]
const contact: FloatingNavLinkItem = { href: '/contact', label: 'Contact', icon: 'contact' }

function Nav({ path = '/work' }: { path?: string }) {
  return (
    <FloatingNavProvider currentPath={path}>
      <FloatingDesktopNav navLabel="Desktop" currentPath={path} items={items} />
      <FloatingMobileMenuButton menuOpenLabel="Open menu" menuCloseLabel="Close menu" />
      <FloatingMobileDrawer navLabel="Mobile" currentPath={path} items={items} contactItem={contact} />
    </FloatingNavProvider>
  )
}

beforeEach(() => {
  stubMatchMedia((q) => q.includes('reduced-motion'))
  annotations.calls.length = 0
})
afterEach(cleanup)

const openButton = () => screen.getByRole('button', { name: 'Open menu' })
const drawer = () => screen.queryByRole('navigation', { name: 'Mobile' })
const closed = () => waitFor(() => expect(drawer()).toBeNull())

describe('FloatingNavClient', () => {
  it('underlines the current route and circles a hovered one', () => {
    renderIntl(<Nav />)
    const desktop = screen.getByRole('navigation', { name: 'Desktop' })
    expect(within(desktop).getByRole('link', { name: 'Work' }).getAttribute('aria-current')).toBe('page')
    expect(annotations.calls.map((a) => a.type)).toEqual(['underline'])
    const about = within(desktop).getByRole('link', { name: 'About' })
    fireEvent.mouseEnter(about)
    expect(annotations.calls.at(-1)!.type).toBe('circle')
    fireEvent.mouseLeave(about)
    expect(annotations.calls.at(-1)!.remove).toHaveBeenCalled()
    fireEvent.focus(about)
    fireEvent.blur(about)
    expect(annotations.calls.at(-1)!.remove).toHaveBeenCalled()
  })

  it('opens the drawer with link parity and aria state', async () => {
    renderIntl(<Nav path="/about" />)
    expect(openButton().getAttribute('aria-expanded')).toBe('false')
    // aria-controls only points at the drawer while it exists (it is not rendered closed).
    expect(openButton().getAttribute('aria-controls')).toBeNull()
    fireEvent.click(openButton())
    const button = screen.getByRole('button', { name: 'Close menu' })
    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(button.getAttribute('aria-controls')).toBe('studio-mobile-nav')
    const panel = document.getElementById('studio-mobile-nav')!
    expect(within(panel).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual([
      '/work', '/about', '/services', '/resume', '/contact',
    ])
    expect(within(panel).getByRole('link', { name: 'About' }).getAttribute('aria-current')).toBe('page')
    fireEvent.click(button)
    await closed()
  })

  it('closes on Escape, outside pointer and link click', async () => {
    renderIntl(<Nav />)
    fireEvent.click(openButton())
    fireEvent.keyDown(document, { key: 'a' })
    fireEvent.pointerDown(document.getElementById('studio-mobile-nav')!)
    expect(drawer()).not.toBeNull()
    fireEvent.keyDown(document, { key: 'Escape' })
    await closed()
    fireEvent.click(openButton())
    fireEvent.pointerDown(document.body)
    await closed()
    fireEvent.click(openButton())
    fireEvent.click(within(drawer()!).getByRole('link', { name: 'Services' }))
    await closed()
    fireEvent.click(openButton())
    fireEvent.click(within(document.getElementById('studio-mobile-nav')!).getByRole('link', { name: 'Contact' }))
    await closed()
  })

  it('closes when the route changes', async () => {
    const view = renderIntl(<Nav />)
    fireEvent.click(openButton())
    await act(async () => view.rerender(<Nav path="/resume" />))
    await closed()
  })

  it('animates when motion is allowed', async () => {
    stubMatchMedia((q) => !q.includes('reduce'))
    await act(async () => {
      renderIntl(<Nav />)
    })
    fireEvent.click(openButton())
    expect(drawer()).not.toBeNull()
  })

  it('renders menu parts only inside the provider; desktop nav works without', () => {
    const view = renderIntl(
      <>
        <FloatingMobileMenuButton menuOpenLabel="Open menu" menuCloseLabel="Close menu" />
        <FloatingMobileDrawer navLabel="Mobile" currentPath="/" items={items} contactItem={contact} />
      </>,
    )
    expect(screen.queryByRole('button')).toBeNull()
    view.unmount()
    renderIntl(<FloatingDesktopNav navLabel="Desktop" currentPath="/" items={items} />)
    expect(screen.getAllByRole('link')).toHaveLength(4)
  })

  it('draws every icon decoratively', () => {
    const { container } = renderIntl(
      <>
        {(['work', 'about', 'services', 'resume', 'contact'] as const).map((icon) => (
          <NavLinkIcon key={icon} icon={icon} />
        ))}
      </>,
    )
    expect(container.querySelectorAll('svg[aria-hidden="true"]')).toHaveLength(5)
  })
})
