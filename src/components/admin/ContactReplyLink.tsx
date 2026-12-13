'use client'

import { useField, useTranslation } from '@payloadcms/ui'

/**
 * US2 (T022): one-click `mailto:` reply affordance inside the ContactMessages
 * edit view, matching the email field value without duplicating data.
 */
export function ContactReplyLink() {
  const { value } = useField<string>({ path: 'email' })
  const { i18n } = useTranslation()
  const email = typeof value === 'string' ? value.trim() : ''
  if (!email) return null

  const label = i18n.language === 'ar' ? `الرد على ${email}` : `Reply to ${email}`

  return (
    <div style={{ marginBlockStart: '0.5rem' }}>
      <a
        href={`mailto:${email}`}
        className="btn btn--style-secondary btn--size-small"
        style={{ display: 'inline-flex', alignItems: 'center', minHeight: '2.75rem' }}
      >
        {label}
      </a>
    </div>
  )
}
