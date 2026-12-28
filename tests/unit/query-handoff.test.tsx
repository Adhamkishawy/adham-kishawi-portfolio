// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import QueryHandoff from '@/components/QueryHandoff'

const router = { refresh: vi.fn() }
let query = new URLSearchParams()
vi.mock('next/navigation', () => ({ useRouter: () => router, useSearchParams: () => query }))

const open = (page: string, search: string) => {
  query = new URLSearchParams(search)
  return render(<QueryHandoff page={page} />)
}

afterEach(() => {
  cleanup()
  router.refresh.mockClear()
})

describe('QueryHandoff', () => {
  it('asks the server once when the ready-made page stands at an address with a query', () => {
    const view = open('/work', 'category=client')
    view.rerender(<QueryHandoff page="/work" />)
    expect(router.refresh).toHaveBeenCalledTimes(1)
    expect(view.container.innerHTML).toBe('')
  })

  it('asks again when the query changes on the same page', () => {
    const view = open('/contact', '')
    expect(router.refresh).not.toHaveBeenCalled()
    query = new URLSearchParams('message=Hi')
    view.rerender(<QueryHandoff page="/contact" />)
    expect(router.refresh).toHaveBeenCalledTimes(1)
  })

  it('stays quiet for a query the page does not answer', () => {
    open('/faq', 'utm_source=x')
    expect(router.refresh).not.toHaveBeenCalled()
  })
})
