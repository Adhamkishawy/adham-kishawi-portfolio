'use client'
/**
 * The FR-016a dashboard gate (US3 batch C), registered as an admin provider
 * (payload.config.ts admin.components.providers) so it wraps every admin route.
 *
 * On each navigation — except the auth screens (login / logout / forgot / reset) and
 * the 2FA view itself — it asks GET /api/users/2fa/status once: a logged-in session
 * that has not passed the second factor is sent to /admin/two-factor. Payload itself
 * already sends fully anonymous visitors to /admin/login, so those are left alone.
 *
 * Cheap by design: one fetch per pathname change, no interval, no data cached.
 */
import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'

/** Admin routes the gate must never touch. */
const UNGATED = [/^\/admin\/login(\/|$)/, /^\/admin\/logout(\/|$)/, /^\/admin\/forgot(\/|$)/, /^\/admin\/reset(\/|$)/, /^\/admin\/two-factor(\/|$)/]

export const TwoFactorGate = ({ children }: { children?: React.ReactNode }) => {
  const pathname = usePathname()
  const router = useRouter()

  useEffect(() => {
    if (!pathname) {
      return
    }
    const adminPath = pathname.startsWith('/admin') ? pathname : `/admin${pathname}`
    if (UNGATED.some((pattern) => pattern.test(adminPath))) {
      return
    }
    let cancelled = false
    void (async () => {
      try {
        const response = await fetch('/api/users/2fa/status', {
          credentials: 'same-origin',
        })
        if (!response.ok || cancelled) {
          return
        }
        const status = (await response.json()) as {
          loggedIn: boolean
          verified: boolean
        }
        if (!cancelled && status.loggedIn && !status.verified) {
          router.replace('/admin/two-factor')
        }
      } catch {
        // Offline/aborted navigation: Payload's own auth handling still applies.
      }
    })()
    return () => {
      cancelled = true
    }
  }, [pathname, router])

  return <>{children ?? null}</>
}
