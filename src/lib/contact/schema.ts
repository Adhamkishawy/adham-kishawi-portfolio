import { z } from 'zod'

/**
 * The single source of truth for contact-form validation (004 data-model.md §1,
 * contracts/contact-form.md §1). The client island imports it for instant
 * feedback and counters; the server action re-validates every submission with
 * the same object (FR-002) — one definition can never drift.
 */

export const CONTACT_INTENTS = ['hiring', 'freelance_project', 'other'] as const
export type ContactIntent = (typeof CONTACT_INTENTS)[number]

export const CONTACT_LIMITS = {
  name: 100,
  email: 254,
  company: 100,
  message: 2000,
} as const

/** The visitor-facing shape. Honeypot + Turnstile token are handled by the
 * action (contracts §1): the honeypot is checked before parsing (silent
 * discard), the token is required but never a visible field. */
export const contactFormSchema = z.object({
  name: z.string().trim().min(1).max(CONTACT_LIMITS.name),
  email: z
    .email()
    .max(CONTACT_LIMITS.email)
    .transform((value) => value.trim().toLowerCase()),
  company: z.string().trim().max(CONTACT_LIMITS.company).optional().default(''),
  intent: z.enum(CONTACT_INTENTS),
  message: z.string().trim().min(1).max(CONTACT_LIMITS.message),
  locale: z.enum(['en', 'ar']),
})

export type ContactFormInput = z.output<typeof contactFormSchema>

/** Public field keys, used to map Zod issues to per-field bilingual errors. */
export const CONTACT_FIELD_KEYS = ['name', 'email', 'company', 'intent', 'message', 'locale'] as const
export type ContactFieldKey = (typeof CONTACT_FIELD_KEYS)[number]

/** Map a failed parse to `{ field: issue }` for the envelope's `fieldErrors`
 * (contracts/contact-form.md §2). Later issues never overwrite earlier ones. */
export function contactFieldErrors(error: z.ZodError): Partial<Record<ContactFieldKey, string>> {
  const fieldErrors: Partial<Record<ContactFieldKey, string>> = {}
  for (const issue of error.issues) {
    const key = issue.path[0]
    if (typeof key === 'string' && (CONTACT_FIELD_KEYS as readonly string[]).includes(key)) {
      const field = key as ContactFieldKey
      fieldErrors[field] ??= issue.message
    }
  }
  return fieldErrors
}

/** URL prefill (contracts §5): read on mount, truncated to schema limits. */
export function clampPrefill(value: string | null | undefined, max: number): string {
  if (typeof value !== 'string') return ''
  return value.trim().slice(0, max)
}

export function isContactIntent(value: string | null | undefined): value is ContactIntent {
  return value === 'hiring' || value === 'freelance_project' || value === 'other'
}
