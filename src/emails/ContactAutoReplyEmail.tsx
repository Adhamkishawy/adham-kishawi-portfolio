import { Body, Container, Head, Heading, Html, Link, Preview, Text } from 'react-email'

import type { ContactIntent } from '@/lib/contact/schema'

/**
 * The bilingual visitor auto-reply (004 contracts/email-notifications.md §3–§4):
 * receipt confirmation + the response promise + the direct channels. Plain
 * semantic HTML, logical direction (`dir="rtl"` for AR), no tracking pixels,
 * no external images (privacy + speed).
 */

export type EmailLocale = 'en' | 'ar'

export const INTENT_LABELS: Record<ContactIntent, Record<EmailLocale, string>> = {
  hiring: { en: 'Hiring', ar: 'توظيف' },
  freelance_project: { en: 'Freelance project', ar: 'مشروع فريلانس' },
  other: { en: 'Other', ar: 'شيء آخر' },
}

const STRINGS = {
  en: {
    preview: 'Message received — thank you!',
    heading: 'Message received',
    greeting: (name: string) => `Hi ${name},`,
    received: 'Thank you for reaching out — your message arrived safely.',
    promise: (promise: string) => `${promise}`,
    channelsTitle: 'Need a faster reply?',
    whatsapp: 'Message me on WhatsApp',
    email: 'Email me directly',
    closing: 'Talk soon, Adham',
  },
  ar: {
    preview: 'وصلت رسالتك — شكرًا لك!',
    heading: 'وصلت رسالتك',
    greeting: (name: string) => `أهلاً ${name}،`,
    received: 'شكرًا لتواصلك — رسالتك وصلت بأمان.',
    promise: (promise: string) => `${promise}`,
    channelsTitle: 'محتاج رد أسرع؟',
    whatsapp: 'كلّمني على واتساب',
    email: 'ابعتلي إيميل مباشرة',
    closing: ' نتكلم قريب، أدهم',
  },
} as const

export type ContactAutoReplyProps = {
  locale: EmailLocale
  name: string
  responsePromise: string
  channels: { whatsappUrl: string; email: string }
}

export function contactAutoReplySubject(
  locale: EmailLocale,
  responsePromise: string,
): string {
  return locale === 'ar'
    ? `وصلت رسالتك — ${responsePromise}`
    : `Message received — ${responsePromise}`
}

export function ContactAutoReplyEmail({
  locale,
  name,
  responsePromise,
  channels,
}: ContactAutoReplyProps) {
  const t = STRINGS[locale]
  const dir = locale === 'ar' ? 'rtl' : 'ltr'
  return (
    <Html lang={locale} dir={dir}>
      <Head />
      <Preview>{t.preview}</Preview>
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
            maxWidth: '480px',
            margin: '0 auto',
            backgroundColor: '#ffffff',
            borderRadius: '12px',
            padding: '28px',
          }}
        >
          <Heading as="h2" style={{ margin: '0 0 16px', fontSize: '20px' }}>
            {t.heading}
          </Heading>
          <Text style={{ margin: '0 0 8px' }}>{t.greeting(name)}</Text>
          <Text style={{ margin: '0 0 8px' }}>{t.received}</Text>
          <Text style={{ margin: '0 0 20px', fontWeight: 600 }}>{t.promise(responsePromise)}</Text>
          <Text style={{ margin: '0 0 8px', fontSize: '14px', color: '#57534e' }}>
            {t.channelsTitle}
          </Text>
          <Text style={{ margin: '0 0 4px' }}>
            <Link href={channels.whatsappUrl}>{t.whatsapp}</Link>
          </Text>
          <Text style={{ margin: '0 0 20px' }}>
            <Link href={`mailto:${channels.email}`}>{t.email}</Link>
          </Text>
          <Text style={{ margin: 0, fontSize: '14px', color: '#57534e' }}>
            {t.closing}
          </Text>
        </Container>
      </Body>
    </Html>
  )
}

export default ContactAutoReplyEmail
