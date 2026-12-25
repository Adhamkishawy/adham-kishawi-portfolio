'use client'

import { FileDown } from 'lucide-react'

/**
 * "Save as PDF" on /resume: opens the browser's print dialog, where the
 * print styles turn the page into the CV. Shown only once JavaScript runs
 * (the pre-paint script sets `html[data-js]`); without it the page keeps the
 * plain "use your browser's print dialog" hint instead.
 */
export default function PrintCvButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="print-hidden hidden min-h-11 items-center gap-2 rounded-full border-[1.5px] border-ink-line/35 bg-surface/90 px-5 text-sm font-medium text-ink shadow-[2px_3px_0_color-mix(in_srgb,var(--ink-line)_14%,transparent)] transition-all duration-150 hover:-translate-y-0.5 hover:border-accent hover:text-accent [html[data-js]_&]:inline-flex"
    >
      <FileDown aria-hidden="true" className="size-4 shrink-0" />
      <span>{label}</span>
    </button>
  )
}
