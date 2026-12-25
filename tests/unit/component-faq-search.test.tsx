// @vitest-environment jsdom
import { fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import FaqSearch, { type FaqSearchGroup, type FaqSearchLabels } from '@/components/portfolio/FaqSearch'
import { MAX_FAQ_QUERY } from '@/lib/faq-search'

import { cleanup, renderIntl } from './helpers/render-intl'

afterEach(cleanup)

const entry = (id: string, question: string, answer: string) => ({
  id,
  topic: 'pricing' as never,
  question,
  answer,
  featuredOnServices: false,
})
const groups: FaqSearchGroup[] = [
  { topicKey: 'money', heading: 'Money', entries: [entry('1', 'How much does a website cost?', 'It depends.')] },
  { topicKey: 'ar', heading: 'عربي', entries: [entry('2', 'هل تدعم العربية؟', 'أيوه، RTL كامل.')] },
]
const labels: FaqSearchLabels = {
  searchLabel: 'Search the FAQ',
  placeholder: 'Ask…',
  clearLabel: 'Clear search',
  submitLabel: 'Search',
  resultsCount: ['0 results', '1 result', '2 results'],
  noMatches: 'No matches',
  askDirectHint: 'Did not find it?',
  askDirect: 'Ask Adham directly',
  askWhatsApp: 'Ask on WhatsApp',
}

const mount = (props: { initialQuery?: string; whatsappPhone?: string } = {}) =>
  renderIntl(
    <FaqSearch groups={groups} labels={labels} faqPath="/en/faq" contactPath="/en/contact" {...props} />,
  )
const input = () => screen.getByRole('searchbox', { name: 'Search the FAQ' }) as HTMLInputElement
const type = (value: string) => fireEvent.change(input(), { target: { value } })
const headings = () => screen.queryAllByRole('heading', { level: 2 }).map((h) => h.textContent)

describe('FaqSearch', () => {
  it('shows everything with an empty live region and a no-JS GET form', () => {
    mount()
    expect(headings()).toEqual(['Money', 'عربي'])
    expect(screen.getByRole('status').textContent).toBe('')
    const form = screen.getByRole('search')
    expect(form.getAttribute('action')).toBe('/en/faq')
    expect(form.getAttribute('method')).toBe('get')
    expect(input().name).toBe('q')
    expect(screen.queryByRole('link', { name: 'Clear search' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Ask Adham directly' })).toBeNull()
  })

  it('filters as you type and counts politely', () => {
    mount({ whatsappPhone: '+201000000000' })
    type('website price')
    expect(headings()).toEqual(['Money'])
    expect(screen.getByRole('status').textContent).toBe('1 result')
    expect(screen.getByRole('status').getAttribute('aria-live')).toBe('polite')
    expect(screen.getByRole('link', { name: 'Ask Adham directly' }).getAttribute('href')).toBe(
      '/en/contact?intent=other&message=website%20price',
    )
    const whatsapp = screen.getByRole('link', { name: 'Ask on WhatsApp' })
    expect(whatsapp.getAttribute('href')).toBe('https://wa.me/201000000000?text=website%20price')
    expect(whatsapp.getAttribute('rel')).toBe('noopener noreferrer')
    type('العربيه')
    expect(headings()).toEqual(['عربي'])
  })

  it('says when nothing matches and hides WhatsApp without a phone', () => {
    mount()
    type('zzzz & q')
    expect(screen.getByText('No matches')).toBeTruthy()
    expect(headings()).toEqual([])
    expect(screen.queryByRole('link', { name: 'Ask on WhatsApp' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Ask Adham directly' }).getAttribute('href')).toContain('zzzz%20%26%20q')
  })

  it('applies ?q= initially, capped, and clears back with focus', () => {
    mount({ initialQuery: 'website' })
    expect(input().value).toBe('website')
    expect(headings()).toEqual(['Money'])
    const clear = screen.getByRole('link', { name: 'Clear search' })
    expect(clear.getAttribute('href')).toBe('/en/faq')
    expect(fireEvent.click(clear)).toBe(false)
    expect(input().value).toBe('')
    expect(document.activeElement).toBe(input())
    expect(headings()).toHaveLength(2)
    cleanup()
    mount({ initialQuery: 'x'.repeat(MAX_FAQ_QUERY + 50) })
    expect(input().value).toHaveLength(MAX_FAQ_QUERY)
  })

  it('never reloads on Enter', () => {
    mount()
    expect(fireEvent.submit(screen.getByRole('search'))).toBe(false)
  })
})
