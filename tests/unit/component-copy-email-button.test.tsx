// @vitest-environment jsdom
import { act, fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import CopyEmailButton from '@/components/contact/CopyEmailButton'

import { cleanup, renderIntl } from './helpers/render-intl'

const setClipboard = (writeText?: (text: string) => Promise<void>) =>
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: writeText ? { writeText } : undefined })
const setExec = (impl: () => boolean) => {
  const exec = vi.fn(impl)
  Object.defineProperty(document, 'execCommand', { configurable: true, value: exec })
  return exec
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const mount = (variant?: 'plain' | 'pill' | 'quiet') =>
  renderIntl(<CopyEmailButton email="a@b.co" label="Copy email" copiedLabel="Copied!" variant={variant} />)
const press = async () => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button'))
  })
}

describe('CopyEmailButton', () => {
  it('copies, announces politely and resets after 2.5s', async () => {
    const writeText = vi.fn(async () => {})
    setClipboard(writeText)
    mount()
    expect(screen.getByRole('status').textContent).toBe('')
    await press()
    act(() => vi.advanceTimersByTime(1000))
    await press()
    expect(writeText).toHaveBeenCalledWith('a@b.co')
    expect(screen.getByRole('button').textContent).toBe('Copied!')
    expect(screen.getByRole('status').textContent).toBe('Copied!')
    act(() => vi.advanceTimersByTime(2500))
    expect(screen.getByRole('button').textContent).toBe('Copy email')
    expect(screen.getByRole('status').textContent).toBe('')
  })

  it('falls back to execCommand when the clipboard rejects, and cleans its timer', async () => {
    setClipboard(async () => {
      throw new Error('denied')
    })
    const exec = setExec(() => true)
    const view = mount('pill')
    await press()
    expect(exec).toHaveBeenCalledWith('copy')
    expect(screen.getByRole('status').textContent).toBe('Copied!')
    expect(document.querySelector('textarea')).toBeNull()
    const clear = vi.spyOn(globalThis, 'clearTimeout')
    view.unmount()
    expect(clear).toHaveBeenCalled()
  })

  it.each([
    () => false,
    () => {
      throw new Error('unsupported')
    },
  ])('opens the mail app when nothing can copy %#', async (impl) => {
    setClipboard()
    setExec(impl)
    const location = { href: '' }
    vi.stubGlobal('location', location)
    mount('quiet')
    await press()
    expect(location.href).toBe('mailto:a@b.co')
    expect(screen.getByRole('status').textContent).toBe('')
  })
})
