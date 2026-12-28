import { whenQuiet } from './when-quiet'

/**
 * On a fresh visit the stations of Home below the first view are not laid out
 * with the page (`html[data-late]`, appearance-script.ts and globals.css):
 * measuring all of them at once kept slow phones from answering. They are laid
 * out here, one per frame, once the page is quiet. Whatever has to measure the
 * page waits for it with `whenLaidOut`.
 */
const LATE = '.station-group:not([data-laid])'

const waiting = new Set<() => void>()
let laying = false

function layNext(): void {
  const next = document.querySelector<HTMLElement>(LATE)
  if (next) {
    next.dataset.laid = ''
    // A frame with its own layout, then a gap for the visitor's input.
    window.requestAnimationFrame(() => window.setTimeout(layNext, 0))
    return
  }
  laying = false
  delete document.documentElement.dataset.late
  const tasks = [...waiting]
  waiting.clear()
  for (const task of tasks) task()
}

/** `whenQuiet`, and every section of the page has its real size. Returns a function that calls it off. */
export function whenLaidOut(task: () => void, options?: Parameters<typeof whenQuiet>[1]): () => void {
  const cancel = whenQuiet(() => {
    if (!('late' in document.documentElement.dataset)) return task()
    waiting.add(task)
    if (laying) return
    laying = true
    layNext()
  }, options)
  return () => {
    cancel()
    waiting.delete(task)
  }
}
