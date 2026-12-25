'use client'

import { Search, X } from 'lucide-react'
import { useRef, useState } from 'react'

import type { PublicFaqEntry } from '@/lib/content/content-mappers'
import { MAX_FAQ_QUERY, normalizeFaqText, rankFaqGroups } from '@/lib/faq-search'
import { buildWhatsAppUrl } from '@/lib/whatsapp'

import FaqList from './FaqList'

export type FaqSearchGroup = {
  topicKey: string
  heading: string
  entries: PublicFaqEntry[]
}

export type FaqSearchLabels = {
  searchLabel: string
  placeholder: string
  clearLabel: string
  submitLabel: string
  /** Formatted "N matching answers", indexed by N (0..total entries). */
  resultsCount: string[]
  noMatches: string
  askDirectHint: string
  askDirect: string
  askWhatsApp: string
}

type FaqSearchProps = {
  groups: FaqSearchGroup[]
  labels: FaqSearchLabels
  /** `?q=` from the URL (the companion's "Ask me" box and the no-JS submit). */
  initialQuery?: string
  /** `/{locale}/faq`: the form's action and the no-JS "clear" target. */
  faqPath: string
  /** `/{locale}/contact`: the "ask Adham directly" target (message prefilled). */
  contactPath: string
  /** Public E.164 phone from site settings; '' hides the WhatsApp option. */
  whatsappPhone?: string
}

/**
 * US2 (FR-013) + feature 009 "Ask me": bilingual FAQ search.
 *
 * - A real GET form (`?q=`): without JS, Enter reloads the page and the
 *   server renders the filtered list, so the search works everywhere.
 * - With JS, typing filters instantly (normalized Arabic/English/Franco
 *   matching from `@/lib/faq-search`).
 * - Whenever a question is typed, a "didn't find it?" link sends it to the
 *   contact form prefilled, so an unanswered question reaches Adham's inbox
 *   without any new public write endpoint.
 *
 * Labels arrive as props from the `/faq` Server Component, so no client i18n
 * namespaces are loaded here.
 */
export default function FaqSearch({
  groups,
  labels,
  initialQuery = '',
  faqPath,
  contactPath,
  whatsappPhone = '',
}: FaqSearchProps) {
  const [query, setQuery] = useState(initialQuery.slice(0, MAX_FAQ_QUERY))
  const inputRef = useRef<HTMLInputElement>(null)

  const isFiltering = normalizeFaqText(query) !== ''

  // While searching, the topic holding the best answer comes first ("how
  // much is a website?" opens on Pricing, not on the first topic in the list).
  const visibleGroups = isFiltering ? rankFaqGroups(groups, query) : groups

  const totalMatches = isFiltering
    ? visibleGroups.reduce((total, group) => total + group.entries.length, 0)
    : 0

  const askHref = `${contactPath}?intent=other&message=${encodeURIComponent(query.trim())}`
  const whatsappHref = buildWhatsAppUrl(whatsappPhone, query.trim())

  return (
    <div className="flex flex-col gap-10">
      <form
        role="search"
        method="get"
        action={faqPath}
        // With JS the list already filters as you type; Enter must not reload.
        onSubmit={(event) => event.preventDefault()}
      >
        <label htmlFor="faq-search-input" className="block text-sm font-medium text-muted">
          {labels.searchLabel}
        </label>
        <div className="relative mt-2">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-muted"
          />
          <input
            ref={inputRef}
            id="faq-search-input"
            name="q"
            type="search"
            value={query}
            maxLength={MAX_FAQ_QUERY}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={labels.placeholder}
            autoComplete="off"
            enterKeyHint="search"
            className="min-h-11 w-full rounded-xl border border-ink-line/25 bg-surface ps-11 pe-12 text-ink placeholder:text-muted transition-colors focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent [&::-webkit-search-cancel-button]:hidden"
          />
          {query !== '' && (
            // A link, so "clear" also works before hydration (back to the full list).
            <a
              href={faqPath}
              onClick={(event) => {
                event.preventDefault()
                setQuery('')
                inputRef.current?.focus()
              }}
              aria-label={labels.clearLabel}
              className="absolute end-1 top-1/2 inline-flex min-h-11 min-w-11 -translate-y-1/2 items-center justify-center rounded-md text-muted hover:opacity-70"
            >
              <X aria-hidden="true" className="size-5" />
            </a>
          )}
        </div>
        {/* Only matters without JS (Enter submits anyway); kept for assistive tech. */}
        <button type="submit" className="sr-only">
          {labels.submitLabel}
        </button>
        {/* Always mounted so the first count is announced too: screen readers
            often skip a live region that is inserted already filled. */}
        <p role="status" aria-live="polite" className="mt-2 min-h-5 text-sm text-muted">
          {isFiltering
            ? (labels.resultsCount[totalMatches] ?? labels.resultsCount.at(-1) ?? '')
            : ''}
        </p>
      </form>

      {visibleGroups.map((group) => (
        <section key={group.topicKey} aria-labelledby={`faq-topic-${group.topicKey}`}>
          <h2
            id={`faq-topic-${group.topicKey}`}
            className="font-[family-name:var(--font-display)] text-2xl font-medium"
          >
            {group.heading}
          </h2>
          <div className="mt-6">
            <FaqList entries={group.entries} />
          </div>
        </section>
      ))}

      {isFiltering && totalMatches === 0 && (
        <p className="studio-card p-6 text-muted">{labels.noMatches}</p>
      )}

      {isFiltering && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3" data-faq-ask-direct="">
          <p className="text-muted">{labels.askDirectHint}</p>
          <a
            href={askHref}
            className="inline-flex min-h-11 items-center rounded-full border border-accent px-5 font-medium text-accent transition-colors hover:bg-accent hover:text-on-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {labels.askDirect}
          </a>
          {whatsappHref ? (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center px-2 font-medium text-ink underline underline-offset-4 hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {labels.askWhatsApp}
            </a>
          ) : null}
        </div>
      )}
    </div>
  )
}
