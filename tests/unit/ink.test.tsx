// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import InkFilters, { InkFiltersLater } from '@/components/studio/InkFilters'
import InkPointer from '@/components/studio/InkPointer'
import InkWords from '@/components/studio/InkWords'
import { inkWords } from '@/lib/ink-words'

import { installBrowserFakes } from './helpers/studio-dom'

describe('inkWords', () => {
  it('splits by whole words and never inside one', () => {
    expect(inkWords('  Selected   work ')).toEqual(['Selected', 'work'])
    expect(inkWords('أقدر أساعدك إزاي')).toEqual(['أقدر', 'أساعدك', 'إزاي'])
    expect(inkWords('')).toEqual([])
  })

  it('keeps foreign neighbours together in an Arabic heading, so they never swap', () => {
    expect(inkWords('تطبيق React Native للمبيعات (MVP)')).toEqual(['تطبيق', 'React Native', 'للمبيعات', '(MVP)'])
    expect(inkWords('Next.js 16 بالعربي')).toEqual(['Next.js 16', 'بالعربي'])
  })
})

describe('InkPointer', () => {
  let env: ReturnType<typeof installBrowserFakes>
  let top: number
  const begun = vi.fn()

  beforeEach(() => {
    vi.useFakeTimers()
    env = installBrowserFakes()
    top = 5000
    begun.mockClear()
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(() => ({ top }) as DOMRect)
    ;(SVGElement.prototype as unknown as { beginElementAt: unknown }).beginElementAt = begun
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    delete (SVGElement.prototype as unknown as { beginElementAt?: unknown }).beginElementAt
  })

  const page = () => {
    render(
      <main>
        <InkFilters />
        <h1>
          <InkWords opening text="Work" />
        </h1>
        <InkFiltersLater />
        <section data-away="">
          <h2>
            <InkWords text="Selected work" />
          </h2>
          <h3>
            <InkWords text="How it goes" />
          </h3>
        </section>
        <InkPointer />
      </main>,
    )
    // The headings further down are looked for once the page is quiet.
    act(() => void vi.advanceTimersByTime(250))
  }
  const state = (tag: string) => document.querySelector<HTMLElement>(`${tag} [data-ink]`)!.dataset.ink
  const see = () => act(() => env.io[0].callback([{ isIntersecting: true, target: document.querySelector('h2 [data-ink]') }]))

  it('the opening title dries by itself and is plain text afterwards', () => {
    page()
    expect(state('h1')).toBe('opening')
    act(() => void vi.advanceTimersByTime(4000))
    expect(state('h1')).toBe('done')
  })

  it('a heading on an object waits for the camera, soaks in once, then is plain text', async () => {
    page()
    expect(state('h2')).toBe('wait')
    see()
    expect(state('h2')).toBe('wait')
    await act(async () => void delete document.querySelector('section')!.dataset.away)
    expect(state('h2')).toBe('soak')
    expect(begun).toHaveBeenCalled()
    const words = document.querySelectorAll<HTMLElement>('h2 .ink-dry')
    expect(Array.from(words, (word) => word.style.filter)).toEqual([
      expect.stringContaining('#ink-head-0-0'),
      expect.stringContaining('#ink-head-0-1'),
    ])
    act(() => void vi.advanceTimersByTime(4000))
    expect(state('h2')).toBe('done')
    expect(words[0].style.filter).toBe('')
  })

  it('two headings on one object both soak in when the camera arrives', async () => {
    page()
    act(() =>
      env.io[0].callback(
        ['h2', 'h3'].map((tag) => ({ isIntersecting: true, target: document.querySelector(`${tag} [data-ink]`) })),
      ),
    )
    await act(async () => void delete document.querySelector('section')!.dataset.away)
    expect([state('h2'), state('h3')]).toEqual(['soak', 'soak'])
  })

  it('what is already in view is never hidden, and neither is anything under reduced motion', () => {
    top = 100
    page()
    expect(state('h2')).toBe('')
    cleanup()
    top = 5000
    env.setMedia('(prefers-reduced-motion: reduce)', true)
    page()
    expect(state('h2')).toBe('')
  })
})
