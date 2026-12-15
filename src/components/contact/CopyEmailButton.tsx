'use client'

import { useState } from 'react'

/**
 * FR-010 (US3): one-click copy of the public email with visible AND
 * screen-reader-announced feedback. Progressive enhancement beside a plain
 * mailto link — with JS off, the mailto link still works and this button
 * simply renders inert.
 */
export default function CopyEmailButton({
  email,
  label,
  copiedLabel,
}: {
  email: string
  label: string
  copiedLabel: string
}) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email)
    } catch {
      // Clipboard API unavailable or blocked (e.g. headless/http): try execCommand fallback.
      try {
        const el = document.createElement('textarea')
        el.value = email
        el.setAttribute('readonly', '')
        el.style.position = 'fixed'
        el.style.opacity = '0'
        document.body.appendChild(el)
        el.select()
        const ok = document.execCommand('copy')
        document.body.removeChild(el)
        if (!ok) return
      } catch {
        return
      }
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 2500)
  }

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={copy}
        aria-live="polite"
        className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-md border border-ink/25 bg-surface px-4 text-sm underline-offset-4 hover:border-accent hover:underline"
      >
        {copied ? copiedLabel : label}
      </button>
      {copied ? <span className="sr-only">{copiedLabel}</span> : null}
    </span>
  )
}
