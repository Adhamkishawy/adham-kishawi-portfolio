'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useEffect } from 'react'

import { queryPageSubpath } from '@/lib/public-routes'

function AskForQueryPage({ page }: { page: string }) {
  const router = useRouter()
  const query = useSearchParams()

  useEffect(() => {
    if (queryPageSubpath(page, new URLSearchParams(query))) router.refresh()
  }, [page, query, router])

  return null
}

/**
 * For the ready-made pages that have a twin answering a query (src/proxy.ts).
 *
 * A link such as `/work?category=client`, followed before it was prefetched, is
 * answered by Next's router from the ready-made `/work` it already holds: the
 * address changes and the list does not. This notices and asks the server for
 * the page that address stands for.
 *
 * Renders nothing, so its Suspense boundary hides nothing without JavaScript.
 */
export default function QueryHandoff({ page }: { page: string }) {
  return (
    <Suspense fallback={null}>
      <AskForQueryPage page={page} />
    </Suspense>
  )
}
