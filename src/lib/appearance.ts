/**
 * T069 (US5): the appearance module — the single owner of `data-appearance`
 * on <html>. Implements contracts/appearance-events.md exactly; keep that
 * contract in sync when changing anything here.
 *
 * - `getAppearance()` reads the current value from <html>.
 * - `setAppearance(next, 'user')` persists to localStorage (data-model.md §3
 *   VisitorPreferences), updates the attribute + color-scheme, runs the light
 *   shift (T070) and dispatches `appearancechange` on document.
 * - `initAppearance()` is called once after hydration (the LampSwitch mount
 *   effect — the switch lives in the header of every page). It fires the
 *   one-time `initial` event and tracks OS changes while nothing is saved.
 *
 * Listeners (the mascot in 003+, visual layers) never set the attribute
 * themselves — only through `setAppearance()`.
 */

export type Appearance = 'day' | 'night'
export type AppearanceChangeSource = 'initial' | 'user' | 'system'

export type AppearanceChangeDetail = {
  appearance: Appearance
  /** null on the first dispatch (the one-time `initial` event). */
  previous: Appearance | null
  source: AppearanceChangeSource
  reducedMotion: boolean
}

const STORAGE_KEY = 'appearance' // data-model.md §3 VisitorPreferences
const APPEARANCE_EVENT = 'appearancechange'
const TRANSITION_CLASS = 'appearance-transition' // T070, in tokens.css
const TRANSITION_TIMEOUT_MS = 600 // ≥ the 450 ms CSS transition, plus slack
/** Only these CSS properties may transition during the light shift (FR-023a). */
const TRANSITIONED_PROPERTIES = new Set([
  'color',
  'background-color',
  'border-color',
  'opacity',
  'filter',
])

function isValidAppearance(value: unknown): value is Appearance {
  return value === 'day' || value === 'night'
}

function readStoredAppearance(): Appearance | null {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    return isValidAppearance(stored) ? stored : null
  } catch {
    return null // storage blocked → defaults apply with no errors (edge case)
  }
}

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

function systemAppearance(): Appearance {
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'day'
  } catch {
    return 'day'
  }
}

export function getAppearance(): Appearance {
  const current = typeof document === 'undefined' ? null : document.documentElement.dataset.appearance
  return isValidAppearance(current) ? current : 'day'
}

function dispatchAppearanceChange(
  appearance: Appearance,
  previous: Appearance | null,
  source: AppearanceChangeSource,
): void {
  document.dispatchEvent(
    new CustomEvent<AppearanceChangeDetail>(APPEARANCE_EVENT, {
      detail: { appearance, previous, source, reducedMotion: prefersReducedMotion() },
    }),
  )
}

/* ------------------------------------------------------------------ *
 * T070: the temporary light-shift window. `src/lib/appearance.ts` adds *
 * the class for the duration of a user toggle only; the CSS (in        *
 * tokens.css) transitions paint properties only, and removes nothing   *
 * else. Removed on `transitionend` or after a timeout — whichever      *
 * comes first — so normal interactions are never slowed down.          *
 * ------------------------------------------------------------------ */

let stopTransitionWindow: () => void = () => {}

function startTransitionWindow(): void {
  const root = document.documentElement

  stopTransitionWindow() // a rapid double toggle reuses one window
  root.classList.add(TRANSITION_CLASS)

  const timeout = window.setTimeout(stop, TRANSITION_TIMEOUT_MS)
  const onTransitionEnd = (event: Event) => {
    // transitionend bubbles up from every shifting element; the first one
    // that matches our properties ends the window (they all share one start).
    if (TRANSITIONED_PROPERTIES.has((event as TransitionEvent).propertyName)) stop()
  }
  root.addEventListener('transitionend', onTransitionEnd)

  function stop() {
    window.clearTimeout(timeout)
    root.removeEventListener('transitionend', onTransitionEnd)
    root.classList.remove(TRANSITION_CLASS)
    stopTransitionWindow = () => {}
  }
  stopTransitionWindow = stop
}

/* ------------------------------------------------------------------ *
 * System listener: OS theme changes apply only while the visitor has   *
 * no saved choice (contract guarantee).                                *
 * ------------------------------------------------------------------ */

let systemListenerAttached = false
let detachSystemListener: () => void = () => {}

function attachSystemListenerOnce(): void {
  if (systemListenerAttached) return
  try {
    const query = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (event: MediaQueryListEvent) => {
      // Belt and suspenders: a saved choice always wins over the OS.
      if (readStoredAppearance() !== null) return
      applyAppearance(event.matches ? 'night' : 'day', 'system')
    }
    query.addEventListener('change', onChange)
    systemListenerAttached = true
    detachSystemListener = () => {
      query.removeEventListener('change', onChange)
      systemListenerAttached = false
      detachSystemListener = () => {}
    }
  } catch {
    // No matchMedia: OS changes simply aren't tracked.
  }
}

function applyAppearance(next: Appearance, source: 'user' | 'system'): void {
  if (typeof document === 'undefined') return

  const previous = getAppearance()
  if (previous === next) return // no event when the value does not change

  // The class and the attribute change in the same task: CSS takes the
  // transition definition from the after-change style, so the shift runs.
  // Under prefers-reduced-motion the change is instant (FR-023a).
  if (source === 'user' && !prefersReducedMotion()) startTransitionWindow()

  document.documentElement.dataset.appearance = next
  document.documentElement.style.colorScheme = next === 'night' ? 'dark' : 'light'

  if (source === 'user') {
    try {
      window.localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Storage blocked: the choice still applies for this visit.
    }
    // A saved choice is final — the OS no longer overrides it.
    detachSystemListener()
  }

  // Synchronously right after the attribute changed (contract).
  dispatchAppearanceChange(next, previous, source)
}

/**
 * Set and persist the appearance. The switch calls this with source 'user'
 * (the contract's only public source; 'initial' and 'system' are internal).
 */
export function setAppearance(next: Appearance, source: 'user' = 'user'): void {
  applyAppearance(next, source)
}

let initialized = false

/**
 * Call exactly once after hydration (LampSwitch's mount effect). Fires the
 * one-time `initial` appearancechange — previous: null — so late listeners
 * (the mascot loads after LCP) can also just call getAppearance(), and
 * starts following the OS while the visitor has no saved choice.
 */
export function initAppearance(): void {
  if (initialized || typeof document === 'undefined') return
  initialized = true

  const root = document.documentElement

  // The inline head script (T068) has already set the attribute before
  // paint. If it somehow didn't run, compute the value now — still before
  // the initial event, without dispatching a second change.
  if (!isValidAppearance(root.dataset.appearance)) {
    const next = readStoredAppearance() ?? systemAppearance()
    root.dataset.appearance = next
    root.style.colorScheme = next === 'night' ? 'dark' : 'light'
  }

  dispatchAppearanceChange(getAppearance(), null, 'initial')

  if (readStoredAppearance() === null) attachSystemListenerOnce()
}
