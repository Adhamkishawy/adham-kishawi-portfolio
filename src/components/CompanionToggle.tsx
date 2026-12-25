'use client'

import { UserRound, UserRoundX } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useCallback, useSyncExternalStore } from 'react'

import {
  readCompanionHidden,
  subscribeCompanionHidden,
  writeCompanionHidden,
} from '@/lib/companion-dock'
import { callCompanion, isCompanionAside } from '@/lib/companion-words'

/**
 * Free-floating show/hide control for the studio companion (2026-12-18,
 * Adham: moved out of the header nav into its own corner button). It renders
 * immediately — not behind the dock's idle loader — so the visitor can always
 * bring Adham back. Constant accessible name (WCAG 2.5.3), `aria-pressed`
 * carries the state, `useSyncExternalStore` over `localStorage` so hydration
 * never mismatches. Fixed position: no layout shift.
 */
export default function CompanionToggle() {
  const t = useTranslations('companion')
  const label = t('toggleLabel')
  const hidden = useSyncExternalStore(subscribeCompanionHidden, readCompanionHidden, () => false)

  const handleClick = useCallback(() => {
    // Aside because of the words under him: the first press calls him over.
    if (!hidden && isCompanionAside()) callCompanion()
    else writeCompanionHidden(!hidden)
  }, [hidden])

  return (
    <button
      type="button"
      data-companion-toggle=""
      aria-pressed={!hidden}
      aria-label={label}
      title={label}
      onClick={handleClick}
      className="companion-corner-toggle print-hidden"
    >
      {hidden ? (
        <UserRoundX aria-hidden="true" className="size-[1.125rem] shrink-0" />
      ) : (
        <UserRound aria-hidden="true" className="size-[1.125rem] shrink-0" />
      )}
    </button>
  )
}
