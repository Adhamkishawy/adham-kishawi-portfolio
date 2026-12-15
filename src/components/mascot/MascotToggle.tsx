'use client'

type MascotToggleProps = {
  resting: boolean
  onToggle: () => void
  restLabel: string
  callLabel: string
}

/**
 * Accessible visitor control for resting or calling Adham (`FR-008`, WCAG 2.2.2).
 * Lives outside `#mascot-stage` so keyboard/AT users can always reach it, with
 * `>= 44x44 px` target and matching visible/accessible name (WCAG 2.5.3).
 */
export default function MascotToggle({
  resting,
  onToggle,
  restLabel,
  callLabel,
}: MascotToggleProps) {
  const visibleLabel = resting ? callLabel : restLabel

  return (
    <button
      type="button"
      data-mascot-toggle
      aria-pressed={resting}
      onClick={onToggle}
      className="fixed bottom-4 start-4 z-30 inline-flex min-h-11 min-w-11 items-center gap-2 rounded-full border border-ink/25 bg-surface px-3.5 py-2 text-xs font-medium text-ink shadow-sm transition-colors hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <span
        aria-hidden="true"
        className={`size-2 shrink-0 rounded-full ${resting ? 'bg-muted' : 'bg-accent'}`}
      />
      <span>{visibleLabel}</span>
    </button>
  )
}
