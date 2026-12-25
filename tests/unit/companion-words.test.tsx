// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import CompanionToggle from '@/components/CompanionToggle'
import { readCompanionHidden, writeCompanionHidden } from '@/lib/companion-dock'
import { callCompanion, coversPageContent, subscribeCompanionCall } from '@/lib/companion-words'

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))

const rect = (left: number, top: number, right: number, bottom: number) =>
  ({ left, top, right, bottom, width: right - left, height: bottom - top }) as DOMRect
const SPOT = { left: 300, top: 700, right: 360, bottom: 800 }

/** Lays `html` out: every element with data-box="l,t,r,b" gets that rect; data-line the text's. */
function lay(html: string) {
  document.body.innerHTML = html
}

beforeEach(() => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const box = this.getAttribute('data-box')
    return box ? rect(...(box.split(',').map(Number) as [number, number, number, number])) : rect(0, 0, 0, 0)
  })
  Range.prototype.getClientRects = function (this: Range) {
    const el = this.commonAncestorContainer as Element
    const line = el.getAttribute('data-line') ?? el.getAttribute('data-box')
    return [rect(...(line!.split(',').map(Number) as [number, number, number, number]))] as never
  }
})
afterEach(() => {
  cleanup()
  document.body.innerHTML = ''
  delete document.documentElement.dataset.companionAside
  window.localStorage.clear()
  vi.restoreAllMocks()
})

describe('coversPageContent', () => {
  it('is clear on an empty floor', () => {
    lay('<main><p data-box="0,0,390,600">Words above</p></main>')
    expect(coversPageContent(SPOT)).toBe(false)
  })

  it('sees words, pictures, fields and the footer links under him', () => {
    for (const html of [
      '<main><p data-box="20,690,370,760">Words</p></main>',
      '<main><img data-box="20,690,370,760" alt=""></main>',
      '<main><select data-box="20,690,370,760"></select></main>',
      '<footer><a href="/faq" data-box="280,720,340,764">FAQ</a></footer>',
    ]) {
      lay(html)
      expect(coversPageContent(SPOT), html).toBe(true)
    }
  })

  it('measures the lines, not the box: a short last line leaves him room', () => {
    lay('<main><p data-box="20,690,370,760" data-line="20,690,180,760">Short</p></main>')
    expect(coversPageContent(SPOT)).toBe(false)
  })

  it('ignores decoration and his own parts', () => {
    lay(
      '<main><div aria-hidden="true"><img data-box="0,650,390,844" alt=""></div>' +
        '<div data-companion-dock><button data-box="300,700,360,800">He</button></div></main>',
    )
    expect(coversPageContent(SPOT)).toBe(false)
  })
})

describe('the corner button', () => {
  it('calls him over while he is aside, instead of hiding him', () => {
    const called = vi.fn()
    const unsubscribe = subscribeCompanionCall(called)
    render(<CompanionToggle />)
    document.documentElement.dataset.companionAside = 'true'
    fireEvent.click(screen.getByRole('button'))
    expect(called).toHaveBeenCalledTimes(1)
    expect(readCompanionHidden()).toBe(false)

    document.documentElement.dataset.companionAside = 'false'
    fireEvent.click(screen.getByRole('button'))
    expect(readCompanionHidden()).toBe(true)
    unsubscribe()
    callCompanion()
    expect(called).toHaveBeenCalledTimes(1)
  })

  it('brings him back when he was hidden, aside or not', () => {
    writeCompanionHidden(true)
    document.documentElement.dataset.companionAside = 'true'
    render(<CompanionToggle />)
    fireEvent.click(screen.getByRole('button'))
    expect(readCompanionHidden()).toBe(false)
  })
})
