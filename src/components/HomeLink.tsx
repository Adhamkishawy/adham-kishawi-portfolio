'use client'

import { type ComponentProps, useState } from 'react'

import { Link } from '@/i18n/navigation'

/**
 * A link to Home that prefetches it only once a pointer or the keyboard is on
 * it. Prefetching Home brings the room's art with it (about 290 KB), and the
 * brand mark is on every page, so doing it on sight charged every reader of an
 * inner page for a room they had not asked to see.
 */
export default function HomeLink(props: Omit<ComponentProps<typeof Link>, 'href' | 'prefetch'>) {
  const [wanted, setWanted] = useState(false)
  const want = () => setWanted(true)
  return (
    <Link
      {...props}
      href="/"
      prefetch={wanted ? null : false}
      onPointerEnter={want}
      onFocus={want}
    />
  )
}
