// @vitest-environment jsdom
import { act } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import CairoClock from '@/components/CairoClock'
import { formatCairoTime } from '@/lib/locale-format'

import { cleanup, renderIntl } from './helpers/render-intl'

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-01-15T00:14:30Z')) // 02:14 in Cairo
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const time = (root: HTMLElement) => root.querySelector('time')!

describe('CairoClock', () => {
  it('renders no time on the server', () => {
    const html = renderToString(<CairoClock locale="en" label="Cairo" />)
    expect(html).toContain('Cairo')
    expect(html).not.toContain('dateTime')
    expect(html).not.toContain('2:14')
  })

  it('waits for a quiet moment, then ticks on the minute and never interrupts', () => {
    const { container, unmount } = renderIntl(<CairoClock locale="en" label="Cairo" className="x" />)
    expect(time(container).textContent).toBe('')
    act(() => vi.advanceTimersByTime(700))
    const clock = container.querySelector('[data-cairo-clock]')!
    expect(clock.getAttribute('aria-live')).toBe('off')
    expect(time(container).textContent).toBe('2:14 AM')
    expect(time(container).getAttribute('datetime')).toBe('02:14')
    act(() => vi.advanceTimersByTime(30_000))
    expect(time(container).textContent).toBe('2:15 AM')
    act(() => vi.advanceTimersByTime(60_000))
    expect(time(container).textContent).toBe('2:16 AM')
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('catches up when the tab becomes visible', () => {
    const { container } = renderIntl(<CairoClock locale="en" label="Cairo" />)
    vi.setSystemTime(new Date('2026-01-15T00:40:00Z'))
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(time(container).textContent).toBe('2:40 AM')
  })

  it('uses Arabic digits in Arabic', () => {
    const { container } = renderIntl(<CairoClock locale="ar" label="القاهرة" />, { locale: 'ar' })
    expect(container.textContent).toContain('القاهرة')
    expect(time(container).textContent).toBe(formatCairoTime(new Date('2026-01-15T00:14:00Z'), 'ar'))
    expect(time(container).textContent).toContain('٢:١٤')
  })
})
