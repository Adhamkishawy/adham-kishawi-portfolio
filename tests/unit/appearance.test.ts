// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { appearanceScript } from '@/lib/appearance-script'
import type { AppearanceChangeDetail } from '@/lib/appearance'

// T065 (US5): unit tests for the appearance module and the inline pre-paint
// script, per contracts/appearance-events.md and data-model.md §3
// (VisitorPreferences.appearance: localStorage key `appearance`, values
// `day` | `night`, absent → follow prefers-color-scheme, blocked storage →
// defaults with no errors).

type MediaListener = (event: { matches: boolean }) => void

/** jsdom ships no matchMedia: a stub with a controllable system preference. */
function stubMatchMedia(options: { dark?: boolean; reduced?: boolean } = {}) {
  let dark = options.dark ?? false
  const reduced = options.reduced ?? false
  const listeners = new Set<MediaListener>()

  const matchMedia = (query: string): MediaQueryList =>
    ({
      get matches() {
        if (query.includes('prefers-color-scheme')) return dark
        if (query.includes('prefers-reduced-motion')) return reduced
        return false
      },
      media: query,
      onchange: null,
      addEventListener: (type: string, listener: MediaListener) => {
        if (type === 'change') listeners.add(listener)
      },
      removeEventListener: (type: string, listener: MediaListener) => {
        if (type === 'change') listeners.delete(listener)
      },
      addListener: (listener: MediaListener) => listeners.add(listener),
      removeListener: (listener: MediaListener) => listeners.delete(listener),
      dispatchEvent: () => false,
    }) as unknown as MediaQueryList

  vi.stubGlobal('matchMedia', matchMedia)

  return {
    /** Simulate the OS flipping between light and dark. */
    setSystemDark(next: boolean) {
      dark = next
      for (const listener of listeners) listener({ matches: dark })
    },
  }
}

/** A localStorage whose every access throws (the "blocked storage" edge case). */
function blockLocalStorage() {
  vi.stubGlobal('localStorage', {
    getItem: () => {
      throw new DOMException('Storage is blocked', 'SecurityError')
    },
    setItem: () => {
      throw new DOMException('Storage is blocked', 'QuotaExceededError')
    },
  })
}

/**
 * document is shared across tests in this file: register every capture for
 * removal in afterEach so listeners never leak between tests.
 */
const detachCaptures: Array<() => void> = []

function captureAppearanceEvents(): AppearanceChangeDetail[] {
  const details: AppearanceChangeDetail[] = []
  const listener = (event: Event) => details.push((event as CustomEvent<AppearanceChangeDetail>).detail)
  document.addEventListener('appearancechange', listener)
  const detach = () => document.removeEventListener('appearancechange', listener)
  detachCaptures.push(detach)
  return details
}

const root = () => document.documentElement

/** Run the inline head script exactly as the browser would (T068). */
const runHeadScript = () => new Function(appearanceScript)()

/** Fresh module state per test (initAppearance is once-per-page). */
const importAppearance = async () => await import('@/lib/appearance')

beforeEach(() => {
  vi.resetModules()
  window.localStorage.clear()
  delete root().dataset.appearance
  root().style.colorScheme = ''
  root().className = ''
})

afterEach(() => {
  for (const detach of detachCaptures.splice(0)) detach()
  vi.unstubAllGlobals()
})

describe('inline pre-paint script (T068)', () => {
  it.each([
    ['navigate', '', true],
    ['navigate', '#contact', false],
    ['reload', '', false],
    ['back_forward', '', false],
  ])('leaves the lower sections for later only on a fresh visit to the top (%s %s)', (type, hash, late) => {
    stubMatchMedia({ dark: false })
    delete root().dataset.late
    window.location.hash = hash
    const entries = vi.spyOn(performance, 'getEntriesByType').mockReturnValue([{ type }] as unknown as PerformanceEntryList)
    runHeadScript()
    expect('late' in root().dataset).toBe(late)
    entries.mockRestore()
    window.location.hash = ''
    delete root().dataset.late
  })

  it.each([
    ['a link to a place on the page', '<a href="/en#contact"><span>Contact</span></a>', new MouseEvent('click', { bubbles: true }), false],
    ['the End key', '<span></span>', new KeyboardEvent('keydown', { key: 'End', bubbles: true }), false],
    ['another link', '<a href="/en/work"><span>Work</span></a>', new MouseEvent('click', { bubbles: true }), true],
    ['another key', '<span></span>', new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }), true],
  ])('lays the rest of the page out before a jump inside it (%s)', (_name, html, event, late) => {
    stubMatchMedia({ dark: false })
    const entries = vi.spyOn(performance, 'getEntriesByType').mockReturnValue([{ type: 'navigate' }] as unknown as PerformanceEntryList)
    runHeadScript()
    document.body.innerHTML = html
    document.querySelector('span')!.dispatchEvent(event)
    expect('late' in root().dataset).toBe(late)
    entries.mockRestore()
    document.body.innerHTML = ''
    delete root().dataset.late
  })

  it('a stored value beats the system setting (night saved, system light)', () => {
    stubMatchMedia({ dark: false })
    window.localStorage.setItem('appearance', 'night')

    runHeadScript()

    expect(root().dataset.appearance).toBe('night')
    expect(root().style.colorScheme).toBe('dark')
  })

  it('a stored value beats the system setting (day saved, system dark)', () => {
    stubMatchMedia({ dark: true })
    window.localStorage.setItem('appearance', 'day')

    runHeadScript()

    expect(root().dataset.appearance).toBe('day')
    expect(root().style.colorScheme).toBe('light')
  })

  it('a missing value follows prefers-color-scheme', () => {
    stubMatchMedia({ dark: true })
    runHeadScript()
    expect(root().dataset.appearance).toBe('night')

    delete root().dataset.appearance
    stubMatchMedia({ dark: false })
    runHeadScript()
    expect(root().dataset.appearance).toBe('day')
  })

  it('an invalid stored value is ignored in favour of the system setting', () => {
    stubMatchMedia({ dark: true })
    window.localStorage.setItem('appearance', 'blue')

    runHeadScript()

    expect(root().dataset.appearance).toBe('night')
  })

  it('never throws when localStorage is blocked (edge case)', () => {
    stubMatchMedia({ dark: true })
    blockLocalStorage()

    expect(() => runHeadScript()).not.toThrow()
    expect(root().dataset.appearance).toBe('night')
  })
})

describe('appearance module (T069)', () => {
  it('getAppearance() defaults to day with no attribute', async () => {
    stubMatchMedia({ dark: true })
    const { getAppearance } = await importAppearance()

    expect(getAppearance()).toBe('day')
  })

  it('setAppearance persists, updates data-appearance + color-scheme and dispatches exactly one event', async () => {
    stubMatchMedia({ dark: false, reduced: true }) // reduced: no transition class
    runHeadScript()
    const { getAppearance, setAppearance } = await importAppearance()
    const details = captureAppearanceEvents()

    setAppearance('night', 'user')

    expect(getAppearance()).toBe('night')
    expect(root().dataset.appearance).toBe('night')
    expect(root().style.colorScheme).toBe('dark')
    expect(window.localStorage.getItem('appearance')).toBe('night')
    expect(details).toHaveLength(1)
    expect(details[0]).toEqual({
      appearance: 'night',
      previous: 'day',
      source: 'user',
      reducedMotion: true,
    })
  })

  it('adds the temporary .appearance-transition class and removes it after the timeout', async () => {
    stubMatchMedia({ dark: false, reduced: false })
    runHeadScript()
    const { setAppearance } = await importAppearance()

    vi.useFakeTimers()
    try {
      setAppearance('night', 'user')
      expect(root().classList.contains('appearance-transition')).toBe(true)

      vi.advanceTimersByTime(700)
      expect(root().classList.contains('appearance-transition')).toBe(false)
    } finally {
      vi.useRealTimers()
    }
  })

  it('removes .appearance-transition on transitionend, whichever comes first', async () => {
    stubMatchMedia({ dark: false, reduced: false })
    runHeadScript()
    const { setAppearance } = await importAppearance()

    vi.useFakeTimers()
    try {
      setAppearance('night', 'user')
      expect(root().classList.contains('appearance-transition')).toBe(true)

      const end = new Event('transitionend', { bubbles: true })
      Object.defineProperty(end, 'propertyName', { value: 'background-color' })
      root().dispatchEvent(end)
      expect(root().classList.contains('appearance-transition')).toBe(false)

      // The fallback timeout must not throw or double-remove afterwards.
      vi.advanceTimersByTime(700)
    } finally {
      vi.useRealTimers()
    }
  })

  it('never adds .appearance-transition under prefers-reduced-motion', async () => {
    stubMatchMedia({ dark: false, reduced: true })
    runHeadScript()
    const { setAppearance } = await importAppearance()

    setAppearance('night', 'user')

    expect(root().classList.contains('appearance-transition')).toBe(false)
  })

  it('setting the same value dispatches no event', async () => {
    stubMatchMedia({ dark: false, reduced: true })
    runHeadScript()
    const { setAppearance } = await importAppearance()
    const details = captureAppearanceEvents()

    setAppearance('night', 'user')
    setAppearance('night', 'user')

    expect(details).toHaveLength(1)
  })

  it('initAppearance fires the one-time initial event with previous: null', async () => {
    stubMatchMedia({ dark: true, reduced: false })
    runHeadScript() // → night, nothing saved
    const { initAppearance } = await importAppearance()
    const details = captureAppearanceEvents()

    initAppearance()
    initAppearance() // one-time: a second call must stay silent

    expect(details).toHaveLength(1)
    expect(details[0]).toEqual({
      appearance: 'night',
      previous: null,
      source: 'initial',
      reducedMotion: false,
    })
  })

  it('system events fire only while nothing is saved', async () => {
    const media = stubMatchMedia({ dark: false })
    runHeadScript() // → day, nothing saved
    const { initAppearance } = await importAppearance()
    const details = captureAppearanceEvents()
    initAppearance()

    media.setSystemDark(true)
    expect(root().dataset.appearance).toBe('night')
    expect(details).toHaveLength(2) // initial + system
    expect(details[1]).toEqual({
      appearance: 'night',
      previous: 'day',
      source: 'system',
      reducedMotion: false,
    })

    media.setSystemDark(false)
    expect(details[2]).toMatchObject({ appearance: 'day', previous: 'night', source: 'system' })
  })

  it('a user toggle saves the choice and stops system overrides', async () => {
    const media = stubMatchMedia({ dark: false, reduced: true })
    runHeadScript() // → day, nothing saved → system listener attached
    const { initAppearance, setAppearance } = await importAppearance()
    const details = captureAppearanceEvents()
    initAppearance()

    setAppearance('night', 'user')
    expect(details).toHaveLength(2) // initial + user

    // The OS flipping back to light must not override the saved choice.
    media.setSystemDark(false)
    expect(root().dataset.appearance).toBe('night')
    expect(details).toHaveLength(2)
  })

  it('a value saved before init keeps the system listener detached', async () => {
    const media = stubMatchMedia({ dark: false })
    window.localStorage.setItem('appearance', 'day')
    runHeadScript()
    const { initAppearance } = await importAppearance()
    const details = captureAppearanceEvents()
    initAppearance()

    media.setSystemDark(true)

    expect(root().dataset.appearance).toBe('day')
    expect(details).toHaveLength(1) // initial only
  })

  it('blocked localStorage: setAppearance still applies and dispatches, with no errors', async () => {
    stubMatchMedia({ dark: false, reduced: true })
    blockLocalStorage()
    runHeadScript()
    const { getAppearance, setAppearance } = await importAppearance()
    const details = captureAppearanceEvents()

    expect(() => setAppearance('night', 'user')).not.toThrow()
    expect(getAppearance()).toBe('night')
    expect(root().dataset.appearance).toBe('night')
    expect(details).toHaveLength(1)
  })
})
