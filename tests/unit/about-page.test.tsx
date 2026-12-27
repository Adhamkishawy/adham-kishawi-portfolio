// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import AboutGallery, { GALLERY_QUERY } from '@/components/about/AboutGallery'
import BookRow from '@/components/about/BookRow'
import HungWorks from '@/components/about/HungWorks'
import PageSpeed from '@/components/about/PageSpeed'
import YourFrame from '@/components/about/YourFrame'
import { ease, galleryAt, galleryLength, galleryWayTo, PACE, strideFrame, type GalleryPlan } from '@/lib/gallery'

import { installBrowserFakes } from './helpers/studio-dom'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const plan: GalleryPlan = { view: 1000, wall: 6000, rest: 600, end: 5500 }

describe('the walk along the wall', () => {
  it('starts with him in the opening and ends before the last frame', () => {
    expect(galleryAt(plan, 0)).toEqual({ passed: 0, him: 600 })
    const end = galleryAt(plan, galleryLength(plan))
    expect(end.passed).toBe(5000)
    expect(end.him).toBeCloseTo(5500)
    // Past either end nothing moves on.
    expect(galleryAt(plan, -50)).toEqual(galleryAt(plan, 0))
    expect(galleryAt(plan, 99_999)).toEqual(end)
  })

  it('he never walks backwards on the way there, and never leaves the window', () => {
    let him = 0
    for (let way = 0; way <= galleryLength(plan); way += 25) {
      const at = galleryAt(plan, way)
      expect(at.him).toBeGreaterThanOrEqual(him)
      expect(at.him - at.passed).toBeGreaterThan(0)
      expect(at.him - at.passed).toBeLessThan(plan.view)
      him = at.him
    }
  })

  it('brings a part to just ahead of him', () => {
    const { passed, him } = galleryAt(plan, galleryWayTo(plan, 3000))
    expect(3000 - him).toBeGreaterThan(0)
    expect(3000 - passed).toBeLessThan(plan.view / 2)
    expect(galleryWayTo(plan, 10)).toBe(0)
  })

  it('a wall no longer than the window does not move', () => {
    expect(galleryAt({ view: 1000, wall: 900, rest: 300, end: 200 }, 500)).toEqual({ passed: 0, him: 300 })
  })

  it('takes the eight painted frames over one stride, forwards and back', () => {
    const height = 600
    expect([0, 40, 150, 299, 300].map((way) => strideFrame(way, height))).toEqual([0, 1, 4, 7, 0])
    expect(strideFrame(-1, height)).toBe(7)
  })

  it('the eye follows the scroll softly, whatever the frame rate', () => {
    expect(ease(0)).toBe(0)
    expect(1 - ease(32)).toBeCloseTo((1 - ease(16)) ** 2)
  })
})

describe('AboutGallery', () => {
  let env: ReturnType<typeof installBrowserFakes>
  let now = 0
  /** Too tall for the wall. */
  let tall = false

  const gallery = (
    <AboutGallery>
      <section data-part="" data-look="frames">
        <span className="about-figure" />
        <h2>First</h2>
      </section>
      <section id="books" data-part="" data-look="shelf">
        <a href="#x">Shelf</a>
      </section>
      <section data-part="" data-look="frames">
        <div data-last="" />
      </section>
    </AboutGallery>
  )
  const root = () => document.querySelector<HTMLElement>('.about-gallery')!
  const track = () => document.querySelector<HTMLElement>('.gallery-track')!
  const look = () => document.querySelector<HTMLElement>('.walker-look[data-on]')?.dataset.pose
  const passed = () => 0 - Number(/translate3d\((-?[\d.]+)px/.exec(track().style.transform)?.[1] ?? 0)
  const frames = (count: number) =>
    act(() => {
      for (let i = 0; i < count; i++) env.step((now += 16))
    })
  const scrollTo = (y: number) => {
    Object.defineProperty(window, 'scrollY', { configurable: true, value: y })
    act(() => {
      window.dispatchEvent(new Event('scroll'))
    })
  }

  beforeEach(() => {
    now = 1000
    tall = false
    env = installBrowserFakes({ [GALLERY_QUERY]: true })
    vi.stubGlobal('scrollTo', vi.fn(({ top }: { top: number }) => scrollTo(top)))
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 })
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(1000)
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(800)
    vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(6000)
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const wall = -passed()
      const box = (left: number, width: number, top = 100, height = 500) =>
        ({ left: wall + left, right: wall + left + width, width, top, bottom: top + height, height }) as DOMRect
      // Its first pixels are under the header, above the page's.
      if (this.matches('.about-gallery')) return { ...box(0, 1000), top: -38 - window.scrollY } as DOMRect
      if (this.matches('.about-figure')) return box(500, 200)
      if (this.matches('#books, #books *')) return box(3000, 600)
      if (this.matches('[data-last], section:last-child')) return box(5600, 300)
      if (this.matches('h2')) return box(0, 400, 100, tall ? 700 : 300)
      return box(0, 6000)
    })
  })

  it('without scripts: the parts one under the other, and no walker', () => {
    const host = document.createElement('div')
    host.innerHTML = renderToStaticMarkup(gallery)
    expect(host.querySelectorAll('[data-part]')).toHaveLength(3)
    expect(host.querySelector('.walker')).toBeNull()
  })

  it('small screens and reduced motion: nothing is measured or moved', () => {
    env.setMedia(GALLERY_QUERY, false)
    render(gallery)
    frames(3)
    expect(root().style.getPropertyValue('--run')).toBe('')
    expect(track().style.transform).toBe('')
    expect(env.ro).toHaveLength(0)
  })

  it('at the top of the page the wall has not moved yet', () => {
    render(gallery)
    frames(2)
    expect(passed()).toBe(0)
    expect(parseFloat(root().style.getPropertyValue('--run'))).toBeGreaterThan(5000 / PACE)
  })

  it('the scroll walks him along, and he stops in the pose of the part he is at', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    render(gallery)
    act(() => {
      window.dispatchEvent(new Event('load'))
      vi.advanceTimersByTime(4_000)
    })
    vi.useRealTimers()
    expect(document.querySelector('.walker')).toBeTruthy()
    frames(30)
    expect(look()).toBe('frames')
    scrollTo(3000 / PACE)
    frames(6)
    expect(look()).toBe('walk')
    expect(passed()).toBeGreaterThan(0)
    frames(200)
    expect(passed()).toBeCloseTo(3000, 0)
    expect(look()).toBe('shelf')
    // Nothing keeps running while he stands.
    expect(env.frames.size).toBe(0)
  })

  it('a link to a part and the keyboard bring it into the window', () => {
    render(gallery)
    frames(2)
    window.location.hash = '#books'
    act(() => {
      window.dispatchEvent(new Event('hashchange'))
    })
    frames(200)
    expect(passed()).toBeCloseTo(galleryWayTo({ ...plan, view: 1000 }, 3000), 0)
    window.location.hash = ''
    scrollTo(0)
    frames(200)
    act(() => screen.getByText('Shelf').focus())
    frames(200)
    expect(passed()).toBeGreaterThan(2000)
  })

  it('a part too tall for the wall: the plain page, until it fits again', () => {
    tall = true
    render(gallery)
    frames(2)
    expect('flat' in root().dataset).toBe(true)
    expect(track().style.transform).toBe('')
    scrollTo(900)
    frames(2)
    expect(track().style.transform).toBe('')
    tall = false
    act(() => env.ro[0].emit())
    expect('flat' in root().dataset).toBe(false)
  })

  it('takes everything down when the window becomes small', () => {
    render(gallery)
    frames(2)
    act(() => env.setMedia(GALLERY_QUERY, false))
    expect(track().style.transform).toBe('')
    expect(root().style.getPropertyValue('--run')).toBe('')
    expect(env.ro[0].disconnected).toBe(true)
  })
})

describe('HungWorks', () => {
  it('four paintings in order, each with its card', () => {
    const lines = ['Sketch', 'Design', 'Code', 'Launch']
    render(<HungWorks lines={lines} />)
    const works = screen.getAllByRole('listitem')
    expect(works.map((work) => work.textContent)).toEqual(lines)
    expect(works.every((work) => work.querySelector('img[alt=""]'))).toBe(true)
  })
})

describe('YourFrame', () => {
  const ink = {
    setTransform: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    clearRect: vi.fn(),
  }
  const pointer = (type: string, x: number, y: number, more: object = {}) => {
    const event = new Event(type, { bubbles: true })
    Object.assign(event, { clientX: x, clientY: y, button: 0, pointerId: 1, pointerType: 'mouse', ...more })
    act(() => {
      document.querySelector('canvas')!.dispatchEvent(event)
    })
  }

  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ink as never)
    HTMLCanvasElement.prototype.setPointerCapture = vi.fn()
    render(
      <YourFrame hint="Draw here" clear="Clear">
        <h2>Yours</h2>
      </YourFrame>,
    )
  })

  it('a mouse draws in it, and one button wipes it', () => {
    expect(screen.queryByRole('button')).toBeNull()
    pointer('pointermove', 5, 5)
    expect(ink.stroke).not.toHaveBeenCalled()
    pointer('pointerdown', 10, 10)
    pointer('pointermove', 40, 30)
    expect(ink.lineTo).toHaveBeenCalledWith(40, 30)
    pointer('pointerup', 40, 30)
    pointer('pointermove', 90, 90)
    expect(ink.stroke).toHaveBeenCalledTimes(1)
    act(() => screen.getByRole('button', { name: 'Clear' }).click())
    expect(ink.clearRect).toHaveBeenCalled()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('a finger scrolls the page instead', () => {
    pointer('pointerdown', 10, 10, { pointerType: 'touch' })
    pointer('pointermove', 40, 30, { pointerType: 'touch' })
    expect(ink.stroke).not.toHaveBeenCalled()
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
    expect(document.querySelector('.creed-proof')!.textContent).toMatch(/0\.8/)
  })

  it('says nothing on a connection too slow to prove anything', () => {
    landedOn('/')
    render(<PageSpeed template="Opened in {seconds} s" locale="en" />)
    arrive(17_000)
    expect(document.querySelector('.creed-proof')!.textContent!.trim()).toBe('')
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
