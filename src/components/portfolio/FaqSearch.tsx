'use client'

import { Search, X } from 'lucide-react'
import { useRef, useState, useSyncExternalStore } from 'react'

import type { PublicFaqEntry } from '@/lib/content/content-mappers'
import { filterFaqEntries, normalizeFaqText } from '@/lib/faq-search'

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
  resultsCount: string
  noMatches: string
}

type FaqSearchProps = {
  groups: FaqSearchGroup[]
  labels: FaqSearchLabels
}

/**
 * US2 (FR-013, batch 7): instant bilingual FAQ search — progressive
 * enhancement over the SSR `<details>/<summary>` disclosures. With JS off,
 * every topic group and answer stays in the initial HTML; with JS on,
 * typing filters each group's entries (normalized Arabic + English matching
 * from `@/lib/faq-search`). Labels arrive as props from the `/faq` Server
 * Component, so no new client i18n namespaces are loaded here.
 */
const subscribeNever = () => () => {}
const isClient = () => true
const isServer = () => false

export default function FaqSearch({ groups, labels }: FaqSearchProps) {
  const [query, setQuery] = useState('')
  // Without JS the input could not filter anything, so it stays invisible
  // (space reserved: no layout shift) until hydration makes it work.
  const ready = useSyncExternalStore(subscribeNever, isClient, isServer)
  const inputRef = useRef<HTMLInputElement>(null)

  const isFiltering = normalizeFaqText(query) !== ''

  const visibleGroups = isFiltering
    ? groups
        .map((group) => ({ ...group, entries: filterFaqEntries(group.entries, query) }))
        .filter((group) => group.entries.length > 0)
    : groups

  const totalMatches = isFiltering
    ? visibleGroups.reduce((total, group) => total + group.entries.length, 0)
    : 0

  return (
    <div className="flex flex-col gap-10">
      <div className={ready ? undefined : 'invisible'} data-faq-search-ready={ready}>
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
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={labels.placeholder}
            autoComplete="off"
            className="min-h-11 w-full rounded-xl border border-ink-line/25 bg-surface ps-11 pe-12 text-ink placeholder:text-muted transition-colors focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent [&::-webkit-search-cancel-button]:hidden"
          />
          {query !== '' && (
            <button
              type="button"
              onClick={() => {
                setQuery('')
                inputRef.current?.focus()
              }}
              aria-label={labels.clearLabel}
              className="absolute end-1 top-1/2 inline-flex min-h-11 min-w-11 -translate-y-1/2 items-center justify-center rounded-md text-muted hover:opacity-70"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          )}
        </div>
        {/* Always mounted so the first count is announced too: screen readers
            often skip a live region that is inserted already filled. */}
        <p role="status" aria-live="polite" className="mt-2 min-h-5 text-sm text-muted">
          {isFiltering ? labels.resultsCount.replace('{count}', String(totalMatches)) : ''}
        </p>
      </div>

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
    </div>
  )
}
