import type { PlaceId, SectionPlace } from '@/lib/ask/types'

/**
 * Taking the visitor to a place (specs/014-companion-guide US2, US5). On Home
 * the page glides to the object and the object opens what was asked for; from
 * another page the wish is kept for Home, or the place's own page opens.
 */

/** Heard by the computer (a project comes on) and the bookcase (its book opens). */
export const SHOW_EVENT = 'studioshow'
const WISH_KEY = 'companion-show'

const HOME_SECTIONS: Partial<Record<SectionPlace, string>> = {
  projects: 'featured-work',
  skills: 'skills',
  services: 'services',
  experience: 'experience',
  contact: 'contact',
}

/** The Home section a place stands in, when Home has it. */
export function homeSection(id: PlaceId): SectionPlace | null {
  if (id.startsWith('project:')) return 'projects'
  if (id.startsWith('skill:')) return 'skills'
  return HOME_SECTIONS[id as SectionPlace] ? (id as SectionPlace) : null
}

/** Skills live in the bookcase, which only Home has: a skill asked for elsewhere opens there. */
export const livesOnHome = (id: PlaceId) => id === 'skills' || id.startsWith('skill:')

/** What was asked for before Home opened: a place, or the walk. */
export type Wish = PlaceId | 'walk'

export function keepWish(id: Wish): void {
  try {
    window.sessionStorage.setItem(WISH_KEY, id)
  } catch {
    // Storage closed: Home opens without going further.
  }
}

export function takeWish(): Wish | null {
  try {
    const id = window.sessionStorage.getItem(WISH_KEY)
    window.sessionStorage.removeItem(WISH_KEY)
    return id as Wish | null
  } catch {
    return null
  }
}

const HEADER_CLEAR = 104

/** Where the page rests with this element in the middle, read from the layout: the camera's transforms do not count. */
export function restingTop(el: HTMLElement, viewport: number): number {
  let top = 0
  for (let node: HTMLElement | null = el; node; node = node.offsetParent as HTMLElement | null) top += node.offsetTop
  return Math.max(0, Math.round(top - Math.max(HEADER_CLEAR, (viewport - el.offsetHeight) / 2)))
}

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** How long the way takes: near things are quick, the far end of the room is a walk. */
export const glideMs = (distance: number) => Math.min(2600, 700 + Math.abs(distance) * 0.42)

/** Glides there and says whether it arrived: the visitor's own scroll or key stops it. */
export function glideTo(top: number): Promise<boolean> {
  const from = window.scrollY
  const way = Math.min(top, document.documentElement.scrollHeight - window.innerHeight) - from
  if (calm() || Math.abs(way) < 4) {
    window.scrollTo({ top, behavior: 'instant' })
    return Promise.resolve(true)
  }
  return new Promise((resolve) => {
    const ms = glideMs(way)
    let stopped = false
    const stop = () => {
      stopped = true
    }
    const HANDS = ['wheel', 'touchstart', 'keydown'] as const
    const done = (arrived: boolean) => {
      for (const hand of HANDS) window.removeEventListener(hand, stop)
      resolve(arrived)
    }
    for (const hand of HANDS) window.addEventListener(hand, stop, { passive: true })
    const start = performance.now()
    const step = (now: number) => {
      if (stopped) return done(false)
      const t = Math.min(1, (now - start) / ms)
      const eased = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2
      window.scrollTo({ top: from + way * eased, behavior: 'instant' })
      if (t < 1) requestAnimationFrame(step)
      else done(true)
    }
    requestAnimationFrame(step)
  })
}

/** The object of a Home section: what he stands beside. */
export function sectionObject(section: SectionPlace): HTMLElement | null {
  const id = HOME_SECTIONS[section]
  return id ? document.getElementById(id) : null
}

/** Goes to the place on this Home page and opens it; the object, or null when it is not here or the visitor turned away. */
export async function showOnHome(id: PlaceId): Promise<HTMLElement | null> {
  const section = homeSection(id)
  const object = section && sectionObject(section)
  if (!object) return null
  if (!(await glideTo(restingTop(object, window.innerHeight)))) return null
  if (id.includes(':')) window.dispatchEvent(new CustomEvent(SHOW_EVENT, { detail: id }))
  return object
}

export function subscribeShow(kind: 'project' | 'skill', listener: (slug: string) => void): () => void {
  const onShow = (event: Event) => {
    const id = (event as CustomEvent<unknown>).detail
    if (typeof id === 'string' && id.startsWith(`${kind}:`)) listener(id.slice(kind.length + 1))
  }
  window.addEventListener(SHOW_EVENT, onShow)
  return () => window.removeEventListener(SHOW_EVENT, onShow)
}
