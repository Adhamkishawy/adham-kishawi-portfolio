// @vitest-environment jsdom
import { fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import CompanionToggle from '@/components/CompanionToggle'

import { cleanup, messages, renderIntl } from './helpers/render-intl'

afterEach(() => {
  cleanup()
  window.localStorage.clear()
})

describe('CompanionToggle', () => {
  it.each(['en', 'ar'] as const)('toggles visibility with a constant name (%s)', (locale) => {
    const label = messages[locale].companion.toggleLabel
    renderIntl(<CompanionToggle />, { locale })
    const button = screen.getByRole('button', { name: label })
    expect(button.getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(button)
    expect(button.getAttribute('aria-pressed')).toBe('false')
    expect(button.getAttribute('aria-label')).toBe(label)
    expect(Object.values({ ...window.localStorage }).length).toBe(1)
    fireEvent.click(button)
    expect(button.getAttribute('aria-pressed')).toBe('true')
  })
})
