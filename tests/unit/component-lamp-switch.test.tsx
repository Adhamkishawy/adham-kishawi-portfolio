// @vitest-environment jsdom
import { fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'

import LampSwitch from '@/components/LampSwitch'

import { cleanup, renderIntl, stubMatchMedia } from './helpers/render-intl'

beforeAll(() => stubMatchMedia())
afterEach(() => {
  cleanup()
  window.localStorage.clear()
})

describe('LampSwitch', () => {
  it('toggles night mode, persists it and keeps its name', () => {
    renderIntl(<LampSwitch label="Lamp" />)
    const button = screen.getByRole('button', { name: 'Lamp' })
    expect(button.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(button)
    expect(button.getAttribute('aria-pressed')).toBe('true')
    expect(document.documentElement.dataset.appearance).toBe('night')
    expect(window.localStorage.getItem('appearance')).toBe('night')
    fireEvent.click(button)
    expect(button.getAttribute('aria-pressed')).toBe('false')
    expect(window.localStorage.getItem('appearance')).toBe('day')
  })

  it('never mirrors the icon in Arabic and clears the tug class after its animation', () => {
    renderIntl(<LampSwitch label="اللمبة" />, { locale: 'ar' })
    const button = screen.getByRole('button', { name: 'اللمبة' })
    expect(button.querySelector('span[dir="ltr"]')?.getAttribute('aria-hidden')).toBe('true')
    const shade = button.querySelector('g')!
    fireEvent.click(button)
    expect(shade.classList.contains('lamp-tug')).toBe(true)
    const end = new Event('animationend', { bubbles: true })
    Object.assign(end, { animationName: 'lamp-tug' })
    const webkitEnd = new Event('webkitAnimationEnd', { bubbles: true })
    Object.assign(webkitEnd, { animationName: 'lamp-tug' })
    fireEvent(shade, end)
    fireEvent(shade, webkitEnd)
    expect(shade.classList.contains('lamp-tug')).toBe(false)
  })
})
