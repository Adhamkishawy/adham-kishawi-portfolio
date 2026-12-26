/**
 * Runs `task` once the page has loaded and the browser has a free moment.
 * For decoration and small print only: it keeps their work out of the seconds
 * in which a visitor is waiting for the page to answer. Safari has no
 * `requestIdleCallback`; it gets a short pause after `load` instead.
 * Returns a function that calls the whole thing off.
 */
export function whenQuiet(task: () => void, { timeout = 1_500, pause = 200 } = {}): () => void {
  let cancel = () => {}
  const wait = () => {
    if (typeof window.requestIdleCallback === 'function') {
      const handle = window.requestIdleCallback(() => task(), { timeout })
      cancel = () => window.cancelIdleCallback(handle)
    } else {
      const handle = window.setTimeout(task, pause)
      cancel = () => window.clearTimeout(handle)
    }
  }
  if (document.readyState === 'complete') wait()
  else {
    window.addEventListener('load', wait, { once: true })
    cancel = () => window.removeEventListener('load', wait)
  }
  return () => cancel()
}
