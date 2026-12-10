import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { buildWhatsAppUrl } from '@/lib/whatsapp'

// Read the whatsappUrl pattern straight from the public-settings contract so
// this test fails if the contract and the builder ever drift apart.
const contractPath = fileURLToPath(
  new URL('../../specs/001-site-foundation/contracts/public-settings.schema.json', import.meta.url),
)
const contract = JSON.parse(readFileSync(contractPath, 'utf8')) as {
  properties: { contact: { properties: { whatsappUrl: { pattern: string } } } }
}
const whatsappUrlPattern = new RegExp(contract.properties.contact.properties.whatsappUrl.pattern)

const PHONE_E164 = '+201000000000'
const PHONE_DIGITS = '201000000000'

describe('buildWhatsAppUrl', () => {
  it('builds a wa.me URL from an E.164 phone', () => {
    expect(buildWhatsAppUrl(PHONE_E164, 'Hello')).toBe(`https://wa.me/${PHONE_DIGITS}?text=Hello`)
  })

  it('percent-encodes an Arabic prefill and round-trips it', () => {
    const prefill = 'أهلاً يا أدهم'
    const url = buildWhatsAppUrl(PHONE_E164, prefill)
    const encoded = url.slice(url.indexOf('?text=') + '?text='.length)

    expect(encoded).toBe(encodeURIComponent(prefill))
    expect(decodeURIComponent(encoded)).toBe(prefill)
  })

  it('keeps an empty ?text= query for an empty prefill', () => {
    expect(buildWhatsAppUrl(PHONE_E164, '')).toBe(`https://wa.me/${PHONE_DIGITS}?text=`)
  })

  it('returns an empty string when the phone has no digits', () => {
    expect(buildWhatsAppUrl('', 'Hello')).toBe('')
    expect(buildWhatsAppUrl('+', 'Hello')).toBe('')
  })

  it('produces URLs that satisfy the public-settings whatsappUrl contract', () => {
    expect(buildWhatsAppUrl(PHONE_E164, 'Hello')).toMatch(whatsappUrlPattern)
    expect(buildWhatsAppUrl(PHONE_E164, 'أهلاً يا أدهم')).toMatch(whatsappUrlPattern)
    expect(buildWhatsAppUrl(PHONE_E164, '')).toMatch(whatsappUrlPattern)
  })
})
