// @vitest-environment jsdom
import { act, fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import AmbientEffectsToggle from '@/components/AmbientEffectsToggle'

import { cleanup, renderIntl, stubMatchMedia } from './helpers/render-intl'

beforeEach(() => {
  stubMatchMedia()
  vi.spyOn(navigator, 'hardwareConcurrency', 'get').mockReturnValue(8)
})
afterEach(() => {
  cleanup()
  window.localStorage.clear()
  delete document.documentElement.dataset.season
  delete document.documentElement.dataset.ambientPaused
  vi.restoreAllMocks()
})

const toggle = (label = 'Ambient motion') => screen.getByRole('button', { name: label })

describe('AmbientEffectsToggle', () => {
  it('toggles, persists to localStorage and keeps a constant accessible name', () => {
    renderIntl(<AmbientEffectsToggle label="Ambient motion" ambientEffects="subtle" />)
    expect(toggle().getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(toggle())
    expect(toggle().getAttribute('aria-pressed')).toBe('true')
    expect(window.localStorage.getItem('ambient-effects')).toBe('paused')
    expect(document.documentElement.dataset.ambientPaused).toBe('true')
    expect(toggle().querySelector('line[y1="23.5"]')).not.toBeNull()
    fireEvent.click(toggle())
    expect(window.localStorage.getItem('ambient-effects')).toBe('active')
    expect(toggle().querySelector('line[y1="23.5"]')).toBeNull()
  })

  it('restores a stored pause on mount, with the Arabic label and an LTR dial', () => {
    window.localStorage.setItem('ambient-effects', 'paused')
    renderIntl(<AmbientEffectsToggle label="حركة الجو" ambientEffects="subtle" showLabel />, { locale: 'ar' })
    const button = toggle('حركة الجو')
    expect(button.getAttribute('aria-pressed')).toBe('true')
    expect(document.documentElement.dataset.ambientPaused).toBe('true')
    expect(button.querySelector('span[dir="ltr"]')?.getAttribute('aria-hidden')).toBe('true')
    expect(screen.getByText('حركة الجو').className).not.toContain('sr-only')
  })

  it.each(['winter', 'spring', 'summer', 'autumn', 'default'])('draws a %s glyph', (season) => {
    document.documentElement.dataset.season = season
    renderIntl(<AmbientEffectsToggle label="Ambient motion" ambientEffects="subtle" />)
    expect(toggle().querySelectorAll('svg g > *').length).toBeGreaterThan(0)
  })

  it('renders nothing when the dashboard says off', () => {
    renderIntl(<AmbientEffectsToggle label="Ambient motion" ambientEffects="off" />)
    expect(screen.queryByRole('button')).toBeNull()
    // No control, no motion: the CSS loops rest too (WCAG 2.2.2).
    expect(document.documentElement.dataset.ambientPaused).toBe('true')
    expect(window.localStorage.getItem('ambient-effects')).toBeNull()
  })

  it('renders nothing under reduced motion', async () => {
    stubMatchMedia((q) => q.includes('reduced-motion'))
    await act(async () => {
      renderIntl(<AmbientEffectsToggle label="Ambient motion" ambientEffects="subtle" />)
    })
    expect(screen.queryByRole('button')).toBeNull()
  })
})
