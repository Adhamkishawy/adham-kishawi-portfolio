import { Body, Container, Head, Heading, Html, Preview, Text } from 'react-email'

import { INTENT_LABELS, type EmailLocale } from './ContactAutoReplyEmail'
import type { ContactIntent } from '@/lib/contact/schema'

/**
 * The owner notification (004 contracts/email-notifications.md §1/§4): every
 * stored field in a scannable block, sent to SiteSettings.contact.email with
 * `Reply-To` = the visitor (set by the sender, not the template). The locale
 * matches the visitor's submission so Adham sees what they saw.
 */

const STRINGS = {
  en: {
    preview: (name: string) => `New message from ${name}`,
    heading: 'New contact message',
    from: 'From',
    email: 'Email',
    company: 'Company / team',
    intent: 'Intent',
    locale: 'Language',
    submitted: 'Submitted',
    message: 'Message',
    notDeliveredNote: 'Auto-reply could not be delivered for this message.',
  },
  ar: {
    preview: (name: string) => `رسالة جديدة من ${name}`,
    heading: 'رسالة تواصل جديدة',
    from: 'من',
    email: 'الإيميل',
    company: 'الشركة / الجهة',
    intent: 'سبب التواصل',
    locale: 'اللغة',
    submitted: 'وقت الإرسال',
    message: 'الرسالة',
    notDeliveredNote: 'تعذّر إرسال رد التأكيد للزائر في هذه الرسالة.',
  },
} as const

export type ContactNotificationProps = {
  locale: EmailLocale
  name: string
  email: string
  company?: string
  intent: ContactIntent
  message: string
  submittedAt: string
  autoReplyDelivered: boolean
}

export function contactNotificationSubject(
  locale: EmailLocale,
  intent: ContactIntent,
  name: string,
): string {
  const intentLabel = INTENT_LABELS[intent][locale]
  return locale === 'ar'
    ? `[${intentLabel}] رسالة جديدة من ${name}`
    : `[${intentLabel}] New message from ${name}`
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <Text style={{ margin: '0 0 6px', fontSize: '14px' }}>
      <strong>{label}:</strong> {value}
    </Text>
  )
}

export function ContactNotificationEmail({
  locale,
  name,
  email,
  company,
  intent,
  message,
  submittedAt,
  autoReplyDelivered,
}: ContactNotificationProps) {
  const t = STRINGS[locale]
  const dir = locale === 'ar' ? 'rtl' : 'ltr'
  return (
    <Html lang={locale} dir={dir}>
      <Head />
      <Preview>{t.preview(name)}</Preview>
      <Body
        style={{
          fontFamily: 'system-ui, -apple-system, Segoe UI, Tahoma, sans-serif',
          margin: 0,
          padding: '24px',
          backgroundColor: '#f7f5f1',
        }}
      >
        <Container
          style={{
            maxWidth: '520px',
            margin: '0 auto',
            backgroundColor: '#ffffff',
            borderRadius: '12px',
            padding: '28px',
          }}
        >
          <Heading as="h2" style={{ margin: '0 0 16px', fontSize: '20px' }}>
            {t.heading}
          </Heading>
          <Field label={t.from} value={name} />
          <Field label={t.email} value={email} />
          {company ? <Field label={t.company} value={company} /> : null}
          <Field label={t.intent} value={INTENT_LABELS[intent][locale]} />
          <Field label={t.locale} value={locale === 'ar' ? 'العربية' : 'English'} />
          <Field label={t.submitted} value={submittedAt} />
          <Text style={{ margin: '16px 0 6px', fontSize: '14px' }}>
            <strong>{t.message}:</strong>
          </Text>
          <Text
            style={{
              margin: 0,
              whiteSpace: 'pre-wrap',
              backgroundColor: '#faf9f7',
              border: '1px solid #e7e5e4',
              borderRadius: '8px',
              padding: '12px',
            }}
          >
            {message}
          </Text>
          {autoReplyDelivered ? null : (
            <Text style={{ margin: '16px 0 0', fontSize: '13px', color: '#b45309' }}>
              ⚠ {t.notDeliveredNote}
            </Text>
          )}
        </Container>
      </Body>
    </Html>
  )
}

export default ContactNotificationEmail
