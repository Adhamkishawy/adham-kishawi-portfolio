// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import InkwellScrollComic, {
  ISC_BEATS,
  iscClamp,
  iscCover,
  iscDamp,
  iscEaseInOut,
  iscEaseOut,
  iscLerp,
  iscSpan,
  iscTyped,
  type InkwellScrollComicProps,
} from '@/components/ui/inkwell-scroll-comic'

import { installBrowserFakes, setHidden } from './helpers/studio-dom'

vi.mock('@/i18n/navigation', async () => (await import('./helpers/render-pages')).navigationMock())

const REDUCED = '(prefers-reduced-motion: reduce)'
const captions = ['one', 'two', 'three', 'four', 'five', 'six'] as InkwellScrollComicProps['captions']
const props: InkwellScrollComicProps = {
  locale: 'en',
  name: 'Adham',
  captions,
  outroTitle: 'Outro',
  outroSubtitle: 'Sub',
  cta: { label: 'Talk', href: '/contact' },
  chapterPrefix: 'Chapter',
  scrollHint: 'Scroll',
  panelAlts: ['Panel one', 'Panel two', 'Panel three'],
}

let env: ReturnType<typeof installBrowserFakes>
let clock = 0
let size = { width: 1200, height: 600 }

beforeEach(() => {
  clock = 0
  size = { width: 1200, height: 600 }
  env = installBrowserFakes()
  setHidden(false)
  vi.spyOn(performance, 'now').mockImplementation(() => clock)
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(() => size as DOMRect)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function mount(extra: Partial<InkwellScrollComicProps> = {}) {
  const view = render(<InkwellScrollComic {...props} {...extra} />)
  const $ = (s: string) => view.container.querySelector<HTMLElement>(s)!
  const scroller = $('[data-isc-scroller]')
  Object.defineProperty(scroller, 'scrollHeight', { configurable: true, value: 3600 })
  Object.defineProperty(scroller, 'clientHeight', { configurable: true, value: 600 })
  let top = 0
  Object.defineProperty(scroller, 'scrollTop', { configurable: true, get: () => top })
  /** Advances frames until the loop settles. */
  const settle = () => {
    for (let i = 0; i < 300 && env.frames.size > 0; i++) env.step((clock += 50))
  }
  const to = (p: number) => {
    top = p * 3000
    fireEvent.scroll(scroller)
    settle()
  }
  const panels = () => view.container.querySelectorAll<HTMLElement>('.isc-panel')
  return { ...view, $, scroller, settle, to, panels }
}

describe('maths', () => {
  it('clamps, spans, eases and interpolates', () => {
    expect([iscClamp(-1), iscClamp(2), iscClamp(5, 0, 10)]).toEqual([0, 1, 5])
    expect(iscSpan(0.5, 0, 1)).toBe(0.5)
    expect([iscEaseOut(0), iscEaseOut(1)]).toEqual([0, 1])
    expect([iscEaseInOut(0.25), iscEaseInOut(0.5), iscEaseInOut(1)]).toEqual([0.0625, 0.5, 1])
    expect(iscLerp(10, 20, 0.5)).toBe(15)
    expect(iscDamp(0, 1)).toBe(0)
    expect(iscTyped(10, 2)).toBe(10)
  })

  it('cover never leaves a gap in the frame', () => {
    for (const [fx, fy] of [[0, 0], [1, 1], [0.5, 0.5]] as const) {
      const c = iscCover(1536, 1024, 400, 600, 1.2, fx, fy)
      expect(c.x).toBeLessThanOrEqual(0)
      expect(c.y).toBeLessThanOrEqual(0)
      expect(c.x + c.w).toBeGreaterThanOrEqual(400 - 1e-9)
      expect(c.y + c.h).toBeGreaterThanOrEqual(600 - 1e-9)
    }
  })

  it('keeps every beat ordered inside 0…1', () => {
    const pairs = [...ISC_BEATS.cap, ...Object.entries(ISC_BEATS).filter(([k]) => k !== 'cap').map(([, v]) => v)]
    for (const [a, b] of pairs as Array<readonly [number, number]>) {
      expect(a).toBeLessThan(b)
      expect(a).toBeGreaterThanOrEqual(0)
      expect(b).toBeLessThanOrEqual(1)
    }
  })
})

describe('InkwellScrollComic', { timeout: 20_000 }, () => {
  it('server-renders the whole story for no-JS readers', () => {
    const html = renderToStaticMarkup(<InkwellScrollComic {...props} />)
    expect(html).toContain('one two three four five six')
    expect(html).toContain('Outro')
  })

  it.each([
    ['en', 'ltr'],
    ['ar', 'rtl'],
  ] as const)('%s: text is %s but the art is never mirrored', (locale, dir) => {
    const { container, $ } = mount({ locale })
    expect($('.isc-root').getAttribute('dir')).toBe('ltr')
    for (const s of ['.isc-header', '.isc-cap', '.isc-outro', '.isc-hint', '.isc-title'])
      expect($(s).getAttribute('dir'), s).toBe(dir)
    expect(screen.getByRole('link', { name: 'Talk' }).getAttribute('href')).toBe('/contact')
    expect(Array.from(container.querySelectorAll('[role="img"]'), (p) => p.getAttribute('aria-label'))).toEqual(
      props.panelAlts,
    )
    for (const img of container.querySelectorAll('img')) {
      expect(img.getAttribute('alt')).toBe('')
      expect(img.getAttribute('src')!.startsWith('/studio/comic/')).toBe(true)
    }
  })

  it('plays the three chapters and the outro as the reader scrolls', () => {
    const v = mount()
    v.settle()
    const [a, b, c] = v.panels()
    const chapter = () => v.$('.isc-ch').textContent
    expect(chapter()).toBe('Chapter I / III')
    expect(a!.style.visibility).toBe('visible')
    expect(c!.style.visibility).toBe('hidden')

    v.to(0.5)
    expect(chapter()).toBe('Chapter II / III')
    expect(a!.style.visibility).toBe('hidden')
    expect(b!.style.visibility).toBe('visible')

    v.to(0.91)
    expect(chapter()).toBe('Chapter III / III')
    expect(c!.style.visibility).toBe('visible')
    expect(v.$('.isc-disc').style.visibility).toBe('visible')

    v.to(1)
    expect(v.$('.isc-outro').style.visibility).toBe('visible')
    expect(v.container.querySelectorAll('.isc-cap')[5]!.textContent).toContain('sixsixsix')
    expect(env.frames.size).toBe(0)

    v.to(0)
    expect(v.$('.isc-outro').style.visibility).toBe('hidden')
    expect(v.$('.isc-disc').style.visibility).toBe('hidden')
  })

  it('reduced motion jumps straight to the scroll position without a caret', () => {
    env.setMedia(REDUCED, true)
    const v = mount()
    env.step((clock += 16))
    expect(env.frames.size).toBe(0)
    v.to(0.22)
    expect(env.frames.size).toBe(0)
    for (const caret of v.container.querySelectorAll<HTMLElement>('.isc-caret'))
      expect(caret.style.display).not.toBe('inline-block')
  })

  it('obeys a live reduced-motion flip', () => {
    const v = mount()
    v.settle()
    env.setMedia(REDUCED, true)
    env.step((clock += 16))
    expect(env.frames.size).toBe(0)
  })

  it('lays out for a narrow portrait screen and ignores a zero-sized stage', () => {
    size = { width: 360, height: 640 }
    const v = mount()
    expect(v.$('.isc-root').style.getPropertyValue('--isc-g')).toBe('14px')
    expect(v.$('.isc-root').style.getPropertyValue('--isc-cap-fs')).toBe('12px')
    expect(v.$('.isc-track').style.height).toBe('3840px')
    v.to(0.5)
    size = { width: 0, height: 0 }
    env.ro[0]!.emit()
    expect(v.$('.isc-track').style.height).toBe('3840px')
  })

  it('pauses when hidden or off screen and wakes again', () => {
    const v = mount()
    v.settle()
    env.io[0]!.emit(false)
    fireEvent.scroll(v.scroller)
    expect(env.frames.size).toBe(0)
    env.io[0]!.emit(true)
    expect(env.frames.size).toBe(1)
    v.settle()
    setHidden(true)
    fireEvent.scroll(v.scroller)
    expect(env.frames.size).toBe(0)
    setHidden(false)
    expect(env.frames.size).toBe(1)
  })

  it('releases the loop, observers and listeners on unmount', () => {
    const v = mount()
    v.unmount()
    expect(env.frames.size).toBe(0)
    expect(env.ro[0]!.disconnected).toBe(true)
    expect(env.io[0]!.disconnected).toBe(true)
    expect(env.mediaListeners(REDUCED)).toBe(0)
    fireEvent.scroll(v.scroller)
    setHidden(false)
    expect(env.frames.size).toBe(0)
  })
})
