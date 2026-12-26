// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { startInkCursor } from '@/components/studio/ink-cursor'

import { installBrowserFakes } from './helpers/studio-dom'

const MOUSE = '(hover: hover) and (pointer: fine)'
const CALM = '(prefers-reduced-motion: reduce)'

describe('the pen over ink words', () => {
  let env: ReturnType<typeof installBrowserFakes>
  let stop = () => {}
  const animate = vi.fn()
  const $ = (selector: string) => document.querySelector<HTMLElement>(selector)!
  const shown = () => 'inkPen' in document.documentElement.dataset
  const move = (target: Element, clientX = 10, pointerType = 'mouse') => {
    const event = new MouseEvent('pointermove', { bubbles: true, clientX, clientY: 20 })
    Object.defineProperty(event, 'pointerType', { value: pointerType })
    target.dispatchEvent(event)
  }

  beforeEach(() => {
    env = installBrowserFakes({ [MOUSE]: true })
    animate.mockClear()
    Object.assign(Element.prototype, { animate, getAnimations: () => [] })
    document.body.innerHTML =
      '<h1><span class="ink-word" id="ink">Work</span></h1><a href="#"><span class="ink-word" id="link">Go</span></a><p id="text">x</p>'
  })
  afterEach(() => {
    stop()
    vi.unstubAllGlobals()
  })

  it('stands at the pointer on ink, and nowhere else', () => {
    stop = startInkCursor()
    move($('#ink'), 120)
    expect(shown()).toBe(true)
    expect($('.ink-pen').style.transform).toBe('translate3d(120px, 20px, 0)')
    expect($('.ink-pen').getAttribute('aria-hidden')).toBe('true')
    move($('#text'))
    expect(shown()).toBe(false)
    move($('#link'))
    expect(shown()).toBe(false)
  })

  it('leaves drops as it writes and a larger one when pressed', () => {
    stop = startInkCursor()
    move($('#ink'), 0)
    move($('#ink'), 40)
    expect(animate).toHaveBeenCalledTimes(1)
    $('#ink').dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
    expect(animate).toHaveBeenCalledTimes(2)
    env.step()
    expect($('.ink-pen svg').style.transform).toContain('rotate')
  })

  it('reduced motion: the pen, without lean or drops', () => {
    env.setMedia(CALM, true)
    stop = startInkCursor()
    move($('#ink'), 0)
    move($('#ink'), 200)
    expect(shown()).toBe(true)
    expect(document.querySelector('.ink-drop')).toBeNull()
    expect(env.frames.size).toBe(0)
  })

  it('a finger never sees it, and it cleans up after itself', () => {
    stop = startInkCursor()
    move($('#ink'), 10, 'touch')
    expect(shown()).toBe(false)
    move($('#ink'))
    stop()
    expect(shown()).toBe(false)
    expect(document.querySelector('.ink-pen, .ink-drop')).toBeNull()
    env.setMedia(MOUSE, false)
    stop = startInkCursor()
    expect(document.querySelector('.ink-pen')).toBeNull()
  })
})
