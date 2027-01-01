'use client'

import { useEffect } from 'react'
import { useTranslations } from 'next-intl'

// T045 (FR-022): catch-all boundary for any render error under [locale] that is not
// the handled "settings unavailable" path (which the page renders itself). Shows the
// same localized, friendly copy — never a raw error. The button calls retry(), which
// in this Next version re-fetches and re-renders the segment (reset() would only
// re-render the cached failure).
type LocaleErrorProps = {
  error: unknown
  retry: () => void
}

export default function LocaleError({ error, retry }: LocaleErrorProps) {
  const t = useTranslations('unavailable')

  useEffect(() => {
    // Matches the digest in the server logs. The message is generic in production;
    // nothing sensitive reaches the client.
    console.error(error)
  }, [error])

  return (
    <main id="main" className="px-6 py-16 sm:py-24">
      <div className="mx-auto max-w-[40rem] wrap-anywhere">
        <h1 className="font-[family-name:var(--font-display)] text-balance text-3xl font-normal leading-snug sm:text-4xl">
          {t('title')}
        </h1>
        <p className="mt-4 text-lg text-muted">{t('body')}</p>
        <button
          type="button"
          onClick={() => retry()}
          className="mt-10 inline-flex min-h-11 items-center rounded-md px-4 text-lg underline-offset-4 hover:underline"
        >
          {t('tryAgain')}
        </button>
      </div>
    </main>
  )
}
