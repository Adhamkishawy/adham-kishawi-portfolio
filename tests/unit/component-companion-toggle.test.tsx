// @vitest-environment jsdom
import { act, fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import CompanionToggle from '@/components/CompanionToggle'

import { cleanup, messages, renderIntl } from './helpers/render-intl'

afterEach(() => {
  cleanup()
  window.localStorage.clear()
  delete document.documentElement.dataset.companionOut
})

describe('CompanionToggle', () => {
  it.each(['en', 'ar'] as const)('shows whether he is on screen, with a constant name (%s)', async (locale) => {
    const label = messages[locale].companion.toggleLabel
    renderIntl(<CompanionToggle />, { locale })
    const button = screen.getByRole('button', { name: label })
    expect(button.getAttribute('aria-pressed')).toBe('false')
    await act(async () => void (document.documentElement.dataset.companionOut = 'true'))
    expect(button.getAttribute('aria-pressed')).toBe('true')
    expect(button.getAttribute('aria-label')).toBe(label)
    fireEvent.click(button)
    expect(Object.values({ ...window.localStorage })).toEqual(['true'])
    await act(async () => void (document.documentElement.dataset.companionOut = 'false'))
    expect(button.getAttribute('aria-pressed')).toBe('false')
  })
})
