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
      className="print-hidden hidden min-h-12 items-center gap-2 rounded-full bg-accent px-6 text-base font-semibold text-on-accent transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.98] [html[data-js]_&]:inline-flex"
    >
      <FileDown aria-hidden="true" className="size-[1.125rem] shrink-0" />
      <span>{label}</span>
    </button>
  )
}
