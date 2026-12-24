// @vitest-environment jsdom
import { act, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import AmbientSeasonLoader from '@/components/AmbientSeasonLoader'

import { cleanup, renderIntl, stubMatchMedia } from './helpers/render-intl'

vi.mock('next/dynamic', () => ({
  default: () => (props: { season: string }) => <canvas data-testid="canvas" data-season={props.season} />,
}))

let readyState: DocumentReadyState = 'complete'

beforeEach(() => {
  vi.useFakeTimers()
  stubMatchMedia()
  readyState = 'complete'
  vi.spyOn(document, 'readyState', 'get').mockImplementation(() => readyState)
  vi.spyOn(navigator, 'hardwareConcurrency', 'get').mockReturnValue(8)
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
  Reflect.deleteProperty(window, 'requestIdleCallback')
  Reflect.deleteProperty(window, 'cancelIdleCallback')
})

const canvas = () => screen.queryByTestId('canvas')

describe('AmbientSeasonLoader', () => {
  it('waits for the setTimeout fallback before mounting the canvas', () => {
    renderIntl(<AmbientSeasonLoader season="winter" ambientEffects="subtle" />)
    expect(canvas()).toBeNull()
    act(() => vi.advanceTimersByTime(1500))
    expect(canvas()?.getAttribute('data-season')).toBe('winter')
  })

  it('uses requestIdleCallback when present and cancels it on unmount', () => {
    const request = vi.fn((..._args: unknown[]) => 7)
    const cancel = vi.fn()
    Object.assign(window, { requestIdleCallback: request, cancelIdleCallback: cancel })
    const view = renderIntl(<AmbientSeasonLoader season="summer" ambientEffects="subtle" />)
    expect(request).toHaveBeenCalledWith(expect.any(Function), { timeout: 3000 })
    act(() => (request.mock.calls[0]![0] as () => void)())
    expect(canvas()).not.toBeNull()
    view.unmount()
    expect(cancel).toHaveBeenCalledWith(7)
  })

  it('schedules only after the load event while the document is loading', () => {
    readyState = 'loading'
    renderIntl(<AmbientSeasonLoader season="winter" ambientEffects="subtle" />)
    act(() => vi.advanceTimersByTime(5000))
    expect(canvas()).toBeNull()
    act(() => {
      window.dispatchEvent(new Event('load'))
      vi.advanceTimersByTime(1500)
    })
    expect(canvas()).not.toBeNull()
  })

  it('drops the load listener on unmount', () => {
    readyState = 'loading'
    const remove = vi.spyOn(window, 'removeEventListener')
    renderIntl(<AmbientSeasonLoader season="winter" ambientEffects="subtle" />).unmount()
    expect(remove).toHaveBeenCalledWith('load', expect.any(Function))
  })

  it.each(['off', 'reduced-motion'])('never mounts when suppressed (%s)', (reason) => {
    if (reason === 'reduced-motion') stubMatchMedia(() => true)
    renderIntl(<AmbientSeasonLoader season="winter" ambientEffects={reason === 'off' ? 'off' : 'subtle'} />)
    act(() => vi.advanceTimersByTime(5000))
    expect(canvas()).toBeNull()
  })
})
