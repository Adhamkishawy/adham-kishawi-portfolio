import { render } from 'react-email'
import { describe, expect, it } from 'vitest'

import ContactAutoReplyEmail, {
  contactAutoReplySubject,
} from '@/emails/ContactAutoReplyEmail'
import ContactNotificationEmail, {
  contactNotificationSubject,
} from '@/emails/ContactNotificationEmail'

// 004 T015 (SC-005): the two emails render locale-correct subjects and
// documents — EN LTR and AR RTL (dir attribute), no external images or
// tracking pixels (contracts/email-notifications.md §3–§4).

const CHANNELS = { whatsappUrl: 'https://wa.me/201031445949?text=Hi', email: 'owner@example.com' }
const PROMISE = { en: 'I reply within 24 hours.', ar: 'بردّ خلال ٢٤ ساعة.' }

describe('subjects', () => {
  it('builds the bilingual auto-reply subject around the promise', () => {
    expect(contactAutoReplySubject('en', PROMISE.en)).toBe(`Message received — ${PROMISE.en}`)
    expect(contactAutoReplySubject('ar', PROMISE.ar)).toBe(`وصلت رسالتك — ${PROMISE.ar}`)
  })

  it('builds the notification subject with the intent label and sender', () => {
    expect(contactNotificationSubject('en', 'hiring', 'Sara')).toBe('[Hiring] New message from Sara')
    expect(contactNotificationSubject('ar', 'freelance_project', 'سارة')).toBe(
      '[مشروع فريلانس] رسالة جديدة من سارة',
    )
  })
})

describe('rendered documents', () => {
  it('auto-reply: locale-correct lang/dir, promise and channels present', async () => {
    for (const locale of ['en', 'ar'] as const) {
      const html = await render(
        <ContactAutoReplyEmail
          locale={locale}
          name="Sara"
          responsePromise={PROMISE[locale]}
          channels={CHANNELS}
        />,
      )
      expect(html).toContain(`lang="${locale}"`)
      expect(html).toContain(`dir="${locale === 'ar' ? 'rtl' : 'ltr'}"`)
      expect(html).toContain(PROMISE[locale])
      expect(html).toContain(CHANNELS.whatsappUrl)
      expect(html).toContain(CHANNELS.email)
      expect(html).not.toMatch(/<img|tracking|pixel/i)
    }
  })

  it('notification: carries every stored field and the warning note when the auto-reply failed', async () => {
    const base = {
      locale: 'en' as const,
      name: 'Sara Recruiter',
      email: 'sara@example.com',
      company: 'Nile Digital',
      intent: 'hiring' as const,
      message: 'Are you open to a chat about a frontend role?',
      submittedAt: '2026-12-12T10:00:00.000Z',
    }
    const okHtml = await render(<ContactNotificationEmail {...base} autoReplyDelivered />)
    expect(okHtml).toContain(base.name)
    expect(okHtml).toContain(base.email)
    expect(okHtml).toContain(base.company!)
    expect(okHtml).toContain(base.message)
    expect(okHtml).not.toContain('Auto-reply could not be delivered')

    const failedHtml = await render(<ContactNotificationEmail {...base} autoReplyDelivered={false} />)
    expect(failedHtml).toContain('Auto-reply could not be delivered')
  })
})
