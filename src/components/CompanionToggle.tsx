'use client'

import { UserRound, UserRoundX } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useCallback, useSyncExternalStore } from 'react'

import { writeCompanionHidden } from '@/lib/companion-dock'
import { isCompanionOut, subscribeCompanionOut } from '@/lib/companion-words'

/**
 * Free-floating show/hide control for the studio companion (2026-12-18,
 * Adham: moved out of the header nav into its own corner button). It renders
 * immediately — not behind the dock's idle loader — so the visitor can always
 * bring Adham back. It turns around what is on screen right now: he is there,
 * it hides him; he is not, for whatever reason, it brings him and he stays.
 * Constant accessible name (WCAG 2.5.3), `aria-pressed` carries the state.
 * Fixed position: no layout shift.
 */
export default function CompanionToggle() {
  const t = useTranslations('companion')
  const label = t('toggleLabel')
  const out = useSyncExternalStore(subscribeCompanionOut, isCompanionOut, () => false)

  const handleClick = useCallback(() => {
    writeCompanionHidden(out)
  }, [out])

  return (
    <button
      type="button"
      data-companion-toggle=""
      aria-pressed={out}
      aria-label={label}
      title={label}
      onClick={handleClick}
      className="companion-corner-toggle print-hidden"
    >
      {out ? (
        <UserRound aria-hidden="true" className="size-[1.125rem] shrink-0" />
      ) : (
        <UserRoundX aria-hidden="true" className="size-[1.125rem] shrink-0" />
      )}
    </button>
  )
}
