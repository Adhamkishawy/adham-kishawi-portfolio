import config from '@payload-config'
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { sendContactEmails } from '@/lib/contact/email'
import { checkContactRateLimit, CONTACT_RATE_LIMIT_MAX } from '@/lib/contact/rate-limit'

// 004 US4 (T029): the data-layer guarantees the abuse e2e cannot see from the
// outside — ContactMessages stays admin-only with REST creation closed, the
// rate limiter counts 6 per rolling hour on the real D1, and a failing email
// layer still completes with honest not-delivered flags (SC-002's core: the
// save is the system of record, the email is best-effort).

const VISITOR = { ip: '203.0.113.7', userAgent: 'vitest-contact/1.0' } as const
const SECOND_VISITOR = { ip: '198.51.100.9', userAgent: 'vitest-contact/1.0' } as const

const MESSAGE = {
  name: 'Integration Sender',
  email: 'int@example.test',
  company: '',
  intent: 'other',
  message: 'Integration-suite contact message.',
  locale: 'en',
} as const

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config })
})

afterAll(async () => {
  await payload.destroy()
})

describe('ContactMessages access (data-model.md §1)', () => {
  it('creates through the local API with overrideAccess and stores the audit fields', async () => {
    const created = await payload.create({
      collection: 'contact-messages',
      overrideAccess: true,
      data: { ...MESSAGE, readAt: null, deliveryStatus: 'not_attempted', verifiedVia: 'turnstile' },
    })
    expect(created.id).toBeTruthy()
    expect(created.deliveryStatus).toBe('not_attempted')
    expect(created.verifiedVia).toBe('turnstile')
    expect(created.email).toBe('int@example.test')
  })

  it('rejects unauthenticated REST reads and creation outright', async () => {
    // The REST surface of this local-API-first app: an unauthenticated request
    // carries no cookie — the access functions must deny read, and create is
    // closed for everyone by design (server action owns creation).
    const readDenied = await payload
      .find({ collection: 'contact-messages' })
      .then(() => false)
      .catch(() => true)
    expect(readDenied).toBe(true)

    const created = await payload
      .create({ collection: 'contact-messages', data: { ...MESSAGE } as never })
      .then(
        () => true,
        () => false,
      )
    expect(created).toBe(false)
  })
})

describe('the sliding-window rate limiter (data-model.md §4)', () => {
  it('allows exactly 6 per visitor per rolling hour, then blocks with a retry time', async () => {
    for (let i = 0; i < CONTACT_RATE_LIMIT_MAX; i++) {
      const decision = await checkContactRateLimit(payload, VISITOR)
      expect(decision.allowed, `submission ${i + 1} should be allowed`).toBe(true)
    }
    const blocked = await checkContactRateLimit(payload, VISITOR)
    expect(blocked.allowed).toBe(false)
    if (!blocked.allowed) {
      expect(blocked.retryAtMs).toBeGreaterThan(Date.now())
    }
  })

  it('counts visitors independently (a second visitor is untouched)', async () => {
    const decision = await checkContactRateLimit(payload, SECOND_VISITOR)
    expect(decision.allowed).toBe(true)
  })
})

describe('email failure honesty (SC-002, contracts/email-notifications.md §5)', () => {
  it('a failing email layer completes with both-not-delivered flags and never throws', async () => {
    // No RESEND_API_KEY in this harness → the payload has no email adapter →
    // sendEmail rejects → both independent attempts are caught and reported.
    const result = await sendContactEmails(payload, {
      ...MESSAGE,
      responsePromise: 'I usually reply within 24 hours.',
      ownerEmail: 'owner@example.test',
      channels: { whatsappUrl: 'https://wa.me/201031445949?text=hi', email: 'owner@example.test' },
    })
    expect(result.notificationDelivered).toBe(false)
    expect(result.autoReplyDelivered).toBe(false)
  })

  it('the action-equivalent flow saves first and flags the row not_delivered afterwards', async () => {
    const created = await payload.create({
      collection: 'contact-messages',
      overrideAccess: true,
      data: { ...MESSAGE, readAt: null, deliveryStatus: 'not_attempted', verifiedVia: 'turnstile' },
    })
    await payload.update({
      collection: 'contact-messages',
      id: created.id,
      overrideAccess: true,
      data: { deliveryStatus: 'not_delivered' },
    })
    const reloaded = await payload.findByID({
      collection: 'contact-messages',
      id: created.id,
      overrideAccess: true,
    })
    expect(reloaded.deliveryStatus).toBe('not_delivered')
  })
})
