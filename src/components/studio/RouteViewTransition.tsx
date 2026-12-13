import type { ReactNode } from 'react'
import { ViewTransition } from 'react'

/**
 * T023 (US3, research.md §4): the cross-page transition. Each public page
 * wraps its real <main> in this — a short, opacity-only crossfade of the
 * page body on <Link> navigations (React <ViewTransition>, zero-config in
 * Next 16.5; layouts never animate, so the wrapper must live in every
 * page.tsx, not the locale layout). The room, header and footer stay
 * perfectly still: globals.css pins the ROOT pair with `animation: none`
 * and only the ~180 ms `page-body` fades — pointer events pass through,
 * and every static gate (reduced-motion / ambient-paused /
 * motion-active="false") zeroes it to an instant swap.
 *
 * Not wrapped on purpose: the data-outage fallbacks, 404s and error pages
 * (terminal/degraded states — no route-to-route choreography there), and
 * this component itself is server-renderable (no client JS of ours).
 */
export default function RouteViewTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition name="page-body" share="auto" default="none">
      {children}
    </ViewTransition>
  )
}
