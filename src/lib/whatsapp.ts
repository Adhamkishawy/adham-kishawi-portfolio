// WhatsApp deep links for the contact section. The phone comes from
// SiteSettings.contact.phone and is E.164 (^\+[1-9]\d{7,14}$), see the
// public-settings contract in specs/001-site-foundation/contracts/.

/**
 * Builds a `https://wa.me/<digits>?text=<prefill>` deep link.
 *
 * @param phone E.164 phone number (`+` followed by 8-15 digits).
 * @param prefill Localized message that pre-fills the chat input (may be empty).
 * @returns The wa.me URL, or `''` when the phone has no digits, so missing
 *   data can never render a broken link.
 */
export function buildWhatsAppUrl(phone: string, prefill: string): string {
  const digits = phone.replace(/\D/g, '')
  if (digits.length === 0) return ''
  return `https://wa.me/${digits}?text=${encodeURIComponent(prefill)}`
}
