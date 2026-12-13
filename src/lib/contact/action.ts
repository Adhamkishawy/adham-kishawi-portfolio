'use server'

import { getTranslations } from 'next-intl/server'
import { headers } from 'next/headers'

import {
  CONTACT_FIELD_KEYS,
  contactFieldErrors,
  contactFormSchema,
  type ContactFieldKey,
} from '@/lib/contact/schema'
import { sendContactEmails } from '@/lib/contact/email'
import { checkContactRateLimit } from '@/lib/contact/rate-limit'
import { verifyTurnstile } from '@/lib/contact/turnstile'
import { getSharedPayload } from '@/lib/payload-singleton'
import { getPublicSettings } from '@/lib/settings'

/**
 * The contact-form server action (004 contracts/contact-form.md §2/§4).
 * Posts to the /contact page route itself — never /api/* — so the deployed
 * Worker's fail-closed proxy needs no allowlist change (research §1, spike T001).
 *
 * Pipeline (the §4 order, with its security parenthetical honoured by running
 * the whole limiter after the challenge, so the counter can only ever
 * increment for challenge-passing traffic):
 *
 *   1 Turnstile siteverify (missing/expired → VERIFICATION_FAILED retry)
 *   2 rate limit 6/hour (rejected → RATE_LIMITED with the retry time)
 *   3 honeypot (filled → silent-ok, nothing stored or sent)
 *   4 Zod validation (per-field bilingual errors)
 *   5 SAVE to ContactMessages (before any email — the system of record)
 *   6 email attempt → deliveryStatus (no retries in v1)
 */

export type ContactErrorCode =
  | 'VALIDATION'
  | 'VERIFICATION_FAILED'
  | 'RATE_LIMITED'
  | 'SERVICE_UNAVAILABLE'

export type ContactActionResult =
  | {
      ok: true
      deliveryStatus: 'sent' | 'not_delivered'
      whatsappHref: string
    }
  | {
      ok: false
      code: ContactErrorCode
      fieldErrors?: Partial<Record<ContactFieldKey, string>>
      retryAt?: string
    }

function readLocale(formData: FormData): 'en' | 'ar' {
  return String(formData.get('locale') ?? 'en') === 'ar' ? 'ar' : 'en'
}

async function visitorIdent(): Promise<{ ip: string; userAgent: string }> {
  const h = await headers()
  const forwarded = h.get('x-forwarded-for') ?? ''
  const ip = forwarded.split(',')[0]?.trim() || h.get('cf-connecting-ip')?.trim() || ''
  return { ip, userAgent: h.get('user-agent') ?? '' }
}

export async function submitContactMessage(
  _prev: ContactActionResult,
  formData: FormData,
): Promise<ContactActionResult> {
  const t0 = Date.now()
  const stamp = (label: string) => console.log(`[contact-action] ${label}: ${Date.now() - t0}ms`)
  const locale = readLocale(formData)
  const tErrors = await getTranslations({ locale, namespace: 'contact.errors' })
  stamp('translations')

  // Step 1 — the human-verification challenge (before the limiter, so its
  // counter only ever counts challenge-passing traffic).
  const { ip, userAgent } = await visitorIdent()
  const tokenValue = formData.get('cf-turnstile-response')
  const turnstile = await verifyTurnstile({
    token: typeof tokenValue === 'string' ? tokenValue : '',
    ip,
  })
  stamp('turnstile')
  if (turnstile === 'outage') {
    return { ok: false, code: 'SERVICE_UNAVAILABLE' }
  }
  if (turnstile === 'failed') {
    return { ok: false, code: 'VERIFICATION_FAILED' }
  }

  // Step 2 — the 6/hour sliding window.
  let settings: Awaited<ReturnType<typeof getPublicSettings>>
  try {
    settings = await getPublicSettings(locale)
    stamp('settings')
    const payload = await getSharedPayload()
    stamp('payload')
    const limit = await checkContactRateLimit(payload, { ip, userAgent })
    stamp('rate-limit')
    if (!limit.allowed) {
      const retryAt = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(limit.retryAtMs))
      return { ok: false, code: 'RATE_LIMITED', retryAt }
    }

    // Step 3 — the honeypot: silently discard, teaching the bot nothing.
    const honeypot = String(formData.get('website') ?? '').trim()
    if (honeypot.length > 0) {
      return { ok: true, deliveryStatus: 'not_delivered', whatsappHref: settings.contact.whatsappUrl }
    }

    // Step 4 — the shared Zod schema (server authority).
    const parsed = contactFormSchema.safeParse({
      name: formData.get('name'),
      email: formData.get('email'),
      company: formData.get('company') ?? '',
      intent: formData.get('intent'),
      message: formData.get('message'),
      locale,
    })
    stamp('zod')
    if (!parsed.success) {
      const messages: Partial<Record<ContactFieldKey, string>> = {}
      for (const key of CONTACT_FIELD_KEYS) {
        messages[key] = tErrors(key)
      }
      const fieldErrors = contactFieldErrors(parsed.error)
      const localized: Partial<Record<ContactFieldKey, string>> = {}
      for (const key of Object.keys(fieldErrors) as ContactFieldKey[]) {
        localized[key] = messages[key]
      }
      return { ok: false, code: 'VALIDATION', fieldErrors: localized }
    }

    // Step 5 — SAVE FIRST (the durable system of record, before any email).
    const created = await payload.create({
      collection: 'contact-messages',
      overrideAccess: true,
      data: {
        ...parsed.data,
        readAt: null,
        deliveryStatus: 'not_attempted',
        verifiedVia: 'turnstile',
      },
    })
    stamp('create')

    // Step 6 — the independent best-effort emails, then the final status.
    const result = await sendContactEmails(payload, {
      ...parsed.data,
      responsePromise: settings.contact.responseTimePromise,
      ownerEmail: settings.contact.email,
      channels: { whatsappUrl: settings.contact.whatsappUrl, email: settings.contact.email },
    })
    stamp('emails')
    await payload.update({
      collection: 'contact-messages',
      id: created.id,
      overrideAccess: true,
      data: { deliveryStatus: result.notificationDelivered ? 'sent' : 'not_delivered' },
    })
    stamp('update')

    return {
      ok: true,
      deliveryStatus: result.notificationDelivered ? 'sent' : 'not_delivered',
      whatsappHref: settings.contact.whatsappUrl,
    }
  } catch (error) {
    console.error(
      'contact submission failed honestly:',
      error instanceof Error ? error.message : error,
    )
    return { ok: false, code: 'SERVICE_UNAVAILABLE' }
  }
}
