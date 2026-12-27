'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, Copy } from 'lucide-react'

import { askCompanion } from '@/lib/companion-acts'

type CopyEmailButtonProps = {
  email: string
  label: string
  copiedLabel: string
  /**
   * `plain` (default): the bordered button of the contact page.
   * `pill`: the rounded chip beside the email on the Home contact station.
   * `quiet`: a muted text button for the footer.
   */
  /** `icon` shows only the sign; the label stays for screen readers and the tooltip. */
  variant?: 'plain' | 'pill' | 'quiet' | 'icon'
}

const VARIANT_CLASS: Record<NonNullable<CopyEmailButtonProps['variant']>, string> = {
  plain:
    'inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-md border border-ink/25 bg-surface px-4 text-sm underline-offset-4 hover:border-accent hover:underline',
  pill: 'inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-ink-line/30 bg-surface px-4 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent',
  quiet:
    'inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap text-sm text-muted underline-offset-4 hover:text-ink hover:underline',
  icon: 'inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:text-accent',
}

/** Old-browser copy path: a selected off-screen textarea + `execCommand('copy')`. */
function legacyCopy(text: string): boolean {
  try {
    const el = document.createElement('textarea')
    el.value = text
    el.setAttribute('readonly', '')
    el.style.position = 'fixed'
    el.style.opacity = '0'
    document.body.appendChild(el)
    el.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(el)
    return ok
  } catch {
    return false
  }
}

/**
 * FR-010 (US3): one-click copy of the public email with visible feedback (the
 * button reads "Copied!") and a polite `role="status"` announcement. When the
 * browser cannot copy at all, the click opens the visitor's mail app instead
 * (`mailto:`). Progressive enhancement beside a plain mailto link.
 */
export default function CopyEmailButton({
  email,
  label,
  copiedLabel,
  variant = 'plain',
}: CopyEmailButtonProps) {
  const [copied, setCopied] = useState(false)
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(
    () => () => {
      if (resetTimer.current) clearTimeout(resetTimer.current)
    },
    [],
  )

  const copy = async () => {
    let ok = false
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(email)
        ok = true
      } catch {
        ok = legacyCopy(email)
      }
    } else {
      ok = legacyCopy(email)
    }

    if (!ok) {
      // No clipboard at all: fall back to the mail app.
      window.location.href = `mailto:${email}`
      return
    }

    setCopied(true)
    askCompanion('thumb')
    if (resetTimer.current) clearTimeout(resetTimer.current)
    resetTimer.current = setTimeout(() => setCopied(false), 2500)
  }

  const Icon = copied ? Check : Copy

  return (
    <span className="print-hidden inline-flex items-center">
      <button
        type="button"
        onClick={copy}
        title={variant === 'icon' ? label : undefined}
        className={VARIANT_CLASS[variant]}
      >
        {variant === 'plain' ? null : <Icon aria-hidden="true" className="size-4 shrink-0" />}
        <span className={variant === 'icon' ? 'sr-only' : undefined}>{copied ? copiedLabel : label}</span>
      </button>
      <span role="status" className="sr-only">
        {copied ? copiedLabel : ''}
      </span>
    </span>
  )
}
