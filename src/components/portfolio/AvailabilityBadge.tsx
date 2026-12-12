import { getTranslations } from 'next-intl/server'

import type { Locale } from '@/i18n/routing'
import type { PublicSiteSettings } from '@/lib/settings'

type AvailabilityBadgeProps = {
  availability: PublicSiteSettings['availability']
  locale: Locale
}

/**
 * T034 (US1, FR-002): the current availability from SiteSettings as a semantic
 * status line. Token-only colors (`--surface` / `--accent` / `--ink` /
 * `--muted`) so Daylight and Lamp-on both keep WCAG 2.2 AA contrast
 * (FR-024): ink-on-surface text, decorative accent dot, muted note.
 */
export default async function AvailabilityBadge({
  availability,
  locale,
}: AvailabilityBadgeProps) {
  const t = await getTranslations({ locale, namespace: 'home.availability' })

  return (
    <p
      role="status"
      className="inline-flex flex-wrap items-center gap-2 rounded-md border border-muted/40 bg-surface px-3 py-2 text-sm text-ink wrap-anywhere"
    >
      <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-accent" />
      <span className="font-medium">{t(availability.status)}</span>
      {availability.note ? (
        <span className="text-muted">— {availability.note}</span>
      ) : null}
    </p>
  )
}
