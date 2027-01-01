'use client'

import { useActionState, useEffect, useRef, useState, type FormEvent } from 'react'

import SentLetter from './SentLetter'

import { submitContactMessage, type ContactActionResult } from '@/lib/contact/action'
import {
  CONTACT_LIMITS,
  contactFieldErrors,
  contactFormSchema,
  isContactIntent,
} from '@/lib/contact/schema'
import { intlLocaleTag } from '@/lib/locale-format'

/**
 * The contact-form island (004 contracts/contact-form.md §1–§3, §5–§6): a
 * progressive-enhancement form on /contact only. Every label and state string
 * is server-passed (zero client next-intl — CLIENT_NAMESPACES untouched);
 * the Turnstile widget mounts deferred after the island hydrates and re-runs
 * its challenge after every refused send (a token works once), with all typed
 * input kept. The shared Zod schema runs here first, so a missing field is
 * named at once and never costs a challenge; the server checks again.
 */

export type ContactFormLabels = {
  name: string
  namePlaceholder: string
  email: string
  emailPlaceholder: string
  company: string
  companyPlaceholder: string
  intent: string
  intentPlaceholder: string
  intentOptions: { value: string; label: string }[]
  message: string
  messagePlaceholder: string
  counterTemplate: string
  submit: string
  submitting: string
  errors: Record<(typeof CONTROLLED_FIELDS)[number], string>
  states: {
    success: string
    successWhatsapp: string
    whatsappLabel: string
    rateLimited: string
    verification: string
    unavailable: string
    noJs: string
  }
}

type ContactFormProps = {
  locale: 'en' | 'ar'
  responsePromise: string
  labels: ContactFormLabels
  /** Public always-works-in-dev test key or the real site key (server env). */
  siteKey: string
  /** URL prefill (FR-015), clamped server-side to schema limits. */
  initial: { message: string; intent: string }
}

type TurnstileApi = {
  render: (
    el: HTMLElement,
    options: {
      sitekey: string
      callback: (token: string) => void
      'expired-callback': () => void
      'error-callback': () => void
    },
  ) => string
  reset: (id?: string) => void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

const TURNSTILE_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
const COUNTER_FROM_RATIO = 0.8

function loadTurnstileScript(): Promise<TurnstileApi> {
  // Poll for the global instead of relying on the script's `load` event:
  // React StrictMode's dev double-mount can attach a second listener to an
  // already-loaded script, which never fires — the interval resolves either
  // way (and immediately when the API is already present).
  return new Promise((resolve, reject) => {
    const existing = window.turnstile
    if (existing) return resolve(existing)

    const prev = document.querySelector<HTMLScriptElement>(`script[src="${TURNSTILE_SRC}"]`)
    const script = prev ?? document.createElement('script')
    if (!prev) {
      script.src = TURNSTILE_SRC
      script.async = true
      script.defer = true
      document.head.appendChild(script)
    }

    const startedAt = Date.now()
    const poll = setInterval(() => {
      if (window.turnstile) {
        clearInterval(poll)
        resolve(window.turnstile)
      } else if (Date.now() - startedAt > 15_000) {
        clearInterval(poll)
        reject(new Error('turnstile script did not load'))
      }
    }, 100)
    script.addEventListener('error', () => {
      clearInterval(poll)
      reject(new Error('turnstile script failed'))
    })
  })
}

/**
 * The idle state lives client-side: a `'use server'` file may only export
 * async functions, so no constant can ride along from the action module.
 */
const IDLE_STATE: ContactActionResult = { ok: false, code: 'IDLE' }

/** The controlled fields, in a stable order (the post-reset re-sync list). */
const CONTROLLED_FIELDS = ['name', 'email', 'company', 'intent', 'message'] as const

/** The retry time on the visitor's own clock (the server only knows UTC). */
function clockTime(iso: string, locale: 'en' | 'ar'): string {
  return new Intl.DateTimeFormat(locale === 'ar' ? intlLocaleTag('ar') : 'en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso))
}

/** Take the visitor to the first field that needs them (WCAG 3.3.1). */
function focusFirst(form: HTMLFormElement | null, errors: Partial<Record<string, string>>): void {
  const first = CONTROLLED_FIELDS.find((key) => errors[key])
  const field = first ? form?.elements.namedItem(first) : null
  if (field instanceof HTMLElement) field.focus()
}

export default function ContactForm({
  locale,
  responsePromise,
  labels,
  siteKey,
  initial,
}: ContactFormProps) {
  const [state, formAction, isPending] = useActionState(submitContactMessage, IDLE_STATE)
  // Controlled inputs: React 19 resets uncontrolled form fields after a form
  // action completes — controlled state is what preserves typed input across
  // VERIFICATION_FAILED retries and validation errors (contracts §2).
  const [values, setValues] = useState({
    name: '',
    email: '',
    company: '',
    message: initial.message,
    intent: isContactIntent(initial.intent) ? initial.intent : '',
  })
  const [localErrors, setLocalErrors] = useState<Partial<ContactFormLabels['errors']>>({})
  const widgetRef = useRef<HTMLDivElement | null>(null)
  const widgetId = useRef<string | null>(null)
  const formRef = useRef<HTMLFormElement | null>(null)
  // Latest typed values, readable from effects that must not re-run per keystroke.
  const valuesRef = useRef(values)
  useEffect(() => {
    valuesRef.current = values
  }, [values])

  /**
   * React 19 resets the <form> DOM after every action settles
   * (`requestFormReset`). A controlled <input>/<textarea> is re-applied on the
   * next render through React's value tracker, but a controlled <select> has
   * no tracker: its selection is silently cleared while this island's state
   * still says otherwise, so the retry posts an empty `intent` and fails
   * validation with everything the visitor typed intact (defect found by the
   * deployed preview E2E, 2026-12-14). Re-assert the controlled values after
   * each settled action — never on success (the form unmounts).
   */
  useEffect(() => {
    const form = formRef.current
    if (!form || state.ok) return
    const current = valuesRef.current
    for (const key of CONTROLLED_FIELDS) {
      const field = form.elements.namedItem(key)
      if (
        field instanceof HTMLInputElement ||
        field instanceof HTMLTextAreaElement ||
        field instanceof HTMLSelectElement
      ) {
        if (field.value !== current[key]) field.value = current[key]
      }
    }
  }, [state])

  // Deferred widget mount: only after the island is interactive. The widget
  // injects its own hidden `cf-turnstile-response` input inside the container
  // (inside this form), so it posts with the FormData automatically — the
  // island keeps no token state of its own.
  useEffect(() => {
    let cancelled = false
    loadTurnstileScript()
      .then((api) => {
        if (cancelled || !widgetRef.current) return
        widgetId.current = api.render(widgetRef.current, {
          sitekey: siteKey,
          callback: () => {},
          'expired-callback': () => {},
          'error-callback': () => {},
        })
      })
      .catch(() => {
        // A widget that never mounts simply leaves the token absent — the
        // server rejects with VERIFICATION_FAILED and the retry state shows.
      })
    return () => {
      cancelled = true
    }
  }, [siteKey])

  // A token is spent by the send that carried it, whatever was wrong with that
  // send: every refusal needs a fresh challenge or the retry always fails too.
  useEffect(() => {
    if (!state.ok && state.code !== 'IDLE' && widgetId.current && window.turnstile) {
      window.turnstile.reset(widgetId.current)
    }
    if (!state.ok && state.code === 'VALIDATION') {
      focusFirst(formRef.current, state.fieldErrors ?? {})
    }
  }, [state])

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    const parsed = contactFormSchema.safeParse({ ...values, locale })
    const found = parsed.success ? {} : contactFieldErrors(parsed.error)
    const errors: Partial<ContactFormLabels['errors']> = {}
    for (const key of CONTROLLED_FIELDS) if (found[key]) errors[key] = labels.errors[key]
    setLocalErrors(errors)
    if (Object.keys(errors).length > 0) {
      event.preventDefault()
      focusFirst(event.currentTarget, errors)
    }
  }

  const change = (field: (typeof CONTROLLED_FIELDS)[number], value: string) => {
    setValues((v) => ({ ...v, [field]: value }))
    setLocalErrors(({ [field]: _fixed, ...rest }) => rest)
  }

  const nameLength = values.name.length
  const nameCounterVisible = nameLength >= Math.floor(CONTACT_LIMITS.name * COUNTER_FROM_RATIO)
  const companyLength = values.company.length
  const companyCounterVisible = companyLength >= Math.floor(CONTACT_LIMITS.company * COUNTER_FROM_RATIO)
  const messageLength = values.message.length
  const counterVisible = messageLength >= Math.floor(CONTACT_LIMITS.message * COUNTER_FROM_RATIO)
  const fieldError = (field: (typeof CONTROLLED_FIELDS)[number]) =>
    localErrors[field] ??
    (!state.ok && state.code === 'VALIDATION' ? state.fieldErrors?.[field] : undefined)

  const fieldShell = 'flex flex-col gap-2'
  const inputShell =
    'studio-input min-h-13 w-full rounded-lg px-4 py-3 outline-none focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'
  const errorId = (field: string) => `contact-error-${field}`

  // Terminal success: the form is replaced — no resubmission is possible
  // (edge cases: double submit, reload-after-success).
  if (state.ok) {
    return (
      <div className="grid items-center gap-6 sm:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] sm:gap-10">
      <SentLetter message={values.message} dir={locale === 'ar' ? 'rtl' : 'ltr'} />
      <div role="status" className="flex flex-col gap-3">
        <p className="font-[family-name:var(--font-display)] text-2xl font-normal leading-snug text-balance sm:text-3xl">{labels.states.success}</p>
        <p className="text-muted">{responsePromise}</p>
        {state.deliveryStatus === 'not_delivered' ? (
          <p>
            {labels.states.successWhatsapp}{' '}
            <a className="underline underline-offset-4" href={state.whatsappHref}>
              {labels.states.whatsappLabel}
            </a>
          </p>
        ) : null}
      </div>
      </div>
    )
  }

  return (
    <form ref={formRef} action={formAction} onSubmit={onSubmit} className="flex flex-col gap-6" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <p
        data-nojs-only
        className="rounded-lg border border-muted/30 bg-surface p-4 text-muted"
      >
        {labels.states.noJs}
      </p>

      <div className={fieldShell}>
        <label htmlFor="contact-name">{labels.name}</label>
        <input
          id="contact-name"
          name="name"
          type="text"
          maxLength={CONTACT_LIMITS.name}
          placeholder={labels.namePlaceholder}
          autoComplete="name"
          value={values.name}
          onChange={(event) => change('name', event.target.value)}
          required
          aria-invalid={fieldError('name') ? true : undefined}
          aria-describedby={[
            fieldError('name') ? errorId('name') : null,
            nameCounterVisible ? 'contact-counter-name' : null,
          ]
            .filter(Boolean)
            .join(' ') || undefined}
          className={inputShell}
        />
        {(fieldError('name') || nameCounterVisible) ? (
          <div className="flex flex-col gap-2">
            {fieldError('name') ? (
              <p id={errorId('name')} role="alert" className="text-sm text-accent">
                {fieldError('name')}
              </p>
            ) : null}
            {nameCounterVisible ? (
              <p id="contact-counter-name" className="self-end text-sm text-muted" aria-live="polite">
                {labels.counterTemplate
                  .replace('{count}', String(nameLength))
                  .replace('{max}', String(CONTACT_LIMITS.name))}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className={fieldShell}>
        <label htmlFor="contact-email">{labels.email}</label>
        <input
          id="contact-email"
          name="email"
          type="email"
          maxLength={CONTACT_LIMITS.email}
          placeholder={labels.emailPlaceholder}
          autoComplete="email"
          value={values.email}
          onChange={(event) => change('email', event.target.value)}
          required
          aria-invalid={fieldError('email') ? true : undefined}
          aria-describedby={fieldError('email') ? errorId('email') : undefined}
          className={inputShell}
        />
        {fieldError('email') ? (
          <p id={errorId('email')} role="alert" className="text-sm text-accent">
            {fieldError('email')}
          </p>
        ) : null}
      </div>

      <div className={fieldShell}>
        <label htmlFor="contact-company">{labels.company}</label>
        <input
          id="contact-company"
          name="company"
          type="text"
          maxLength={CONTACT_LIMITS.company}
          placeholder={labels.companyPlaceholder}
          autoComplete="organization"
          value={values.company}
          onChange={(event) => change('company', event.target.value)}
          aria-invalid={fieldError('company') ? true : undefined}
          aria-describedby={[
            fieldError('company') ? errorId('company') : null,
            companyCounterVisible ? 'contact-counter-company' : null,
          ]
            .filter(Boolean)
            .join(' ') || undefined}
          className={inputShell}
        />
        {(fieldError('company') || companyCounterVisible) ? (
          <div className="flex flex-col gap-2">
            {fieldError('company') ? (
              <p id={errorId('company')} role="alert" className="text-sm text-accent">
                {fieldError('company')}
              </p>
            ) : null}
            {companyCounterVisible ? (
              <p
                id="contact-counter-company"
                className="self-end text-sm text-muted"
                aria-live="polite"
              >
                {labels.counterTemplate
                  .replace('{count}', String(companyLength))
                  .replace('{max}', String(CONTACT_LIMITS.company))}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className={fieldShell}>
        <label htmlFor="contact-intent">{labels.intent}</label>
        <div className="relative">
          <select
            id="contact-intent"
            name="intent"
            value={values.intent}
            onChange={(event) => change('intent', event.target.value)}
            required
            aria-invalid={fieldError('intent') ? true : undefined}
            aria-describedby={fieldError('intent') ? errorId('intent') : undefined}
            className={`${inputShell} appearance-none pe-10 ${!values.intent ? 'text-muted' : ''}`}
          >
            <option value="" disabled>
              {labels.intentPlaceholder}
            </option>
            {labels.intentOptions.map((option) => (
              <option key={option.value} value={option.value} className="text-ink">
                {option.label}
              </option>
            ))}
          </select>
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            width="16"
            height="16"
            className="pointer-events-none absolute top-1/2 end-3.5 -translate-y-1/2 stroke-muted"
            fill="none"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M4 6l4 4 4-4" />
          </svg>
        </div>
        {fieldError('intent') ? (
          <p id={errorId('intent')} role="alert" className="text-sm text-accent">
            {fieldError('intent')}
          </p>
        ) : null}
      </div>

      <div className={fieldShell}>
        <label htmlFor="contact-message">{labels.message}</label>
        <textarea
          id="contact-message"
          name="message"
          rows={6}
          maxLength={CONTACT_LIMITS.message}
          placeholder={labels.messagePlaceholder}
          value={values.message}
          onChange={(event) => change('message', event.target.value)}
          required
          aria-invalid={fieldError('message') ? true : undefined}
          aria-describedby={[
            fieldError('message') ? errorId('message') : null,
            counterVisible ? 'contact-counter' : null,
          ]
            .filter(Boolean)
            .join(' ') || undefined}
          className={`${inputShell} resize-y`}
        />
        <div className="flex flex-col gap-2">
          {fieldError('message') ? (
            <p id={errorId('message')} role="alert" className="text-sm text-accent">
              {fieldError('message')}
            </p>
          ) : null}
          {counterVisible ? (
            <p id="contact-counter" className="self-end text-sm text-muted" aria-live="polite">
              {labels.counterTemplate
                .replace('{count}', String(messageLength))
                .replace('{max}', String(CONTACT_LIMITS.message))}
            </p>
          ) : null}
        </div>
      </div>

      {/* The honeypot: hidden from humans and assistive tech, irresistible to bots. */}
      <div aria-hidden="true" style={{ position: 'absolute', insetInlineStart: '-9999px' }}>
        <label htmlFor="contact-website">website</label>
        <input id="contact-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div ref={widgetRef} />

      {!state.ok && state.code === 'RATE_LIMITED' && state.retryAt ? (
        <p role="alert" className="rounded-lg border border-muted/30 bg-surface p-4">
          {labels.states.rateLimited.replace('{time}', clockTime(state.retryAt, locale))}
        </p>
      ) : null}
      {!state.ok && state.code === 'VERIFICATION_FAILED' ? (
        <p role="alert" className="rounded-lg border border-muted/30 bg-surface p-4">
          {labels.states.verification}
        </p>
      ) : null}
      {!state.ok && state.code === 'SERVICE_UNAVAILABLE' ? (
        <p role="alert" className="rounded-lg border border-muted/30 bg-surface p-4">
          {labels.states.unavailable}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={isPending}
        className="me-auto inline-flex min-h-13 w-fit items-center justify-center rounded-full bg-accent px-8 text-lg font-medium text-on-accent transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.98] disabled:translate-y-0 disabled:opacity-60"
      >
        {isPending ? labels.submitting : labels.submit}
      </button>
    </form>
  )
}
