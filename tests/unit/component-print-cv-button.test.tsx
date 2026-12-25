// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import PrintCvButton from '@/components/portfolio/PrintCvButton'

describe('PrintCvButton', () => {
  afterEach(() => vi.restoreAllMocks())

  it('opens the print dialog, never prints itself, and waits for JS to show', () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {})
    render(<PrintCvButton label="Save as PDF" />)
    const button = screen.getByRole('button', { name: 'Save as PDF' })
    expect(button.getAttribute('type')).toBe('button')
    expect(button.className).toContain('print-hidden')
    expect(button.className).toMatch(/(^| )hidden( |$)/)
    expect(button.className).toContain('[html[data-js]_&]:inline-flex')
    fireEvent.click(button)
    expect(print).toHaveBeenCalledOnce()
  })
})
