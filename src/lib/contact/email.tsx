import { render } from 'react-email'
import type { Payload } from 'payload'

import ContactAutoReplyEmail, {
  contactAutoReplySubject,
  type EmailLocale,
} from '@/emails/ContactAutoReplyEmail'
import ContactNotificationEmail, {
  contactNotificationSubject,
} from '@/emails/ContactNotificationEmail'
import type { ContactFormInput } from '@/lib/contact/schema'

/**
 * The two contact emails (004 contracts/email-notifications.md): an auto-reply
 * to the visitor and a notification to Adham — sent through the SAME Resend
 * adapter Payload already uses (EMAIL_FROM / EMAIL_FROM_NAME), so no second
 * transport exists to configure.
 *
 * Contract §5: the two sends are independent — a failed auto-reply never
 * cancels the notification and vice-versa; the stored `deliveryStatus`
 * reflects the NOTIFICATION (the operationally important one), and the
 * auto-reply result rides along for the template's warning note. One attempt,
 * no retries in v1 (clarified 2026-12-12).
 */

export type ContactEmailInput = ContactFormInput & {
  responsePromise: string
  /** Adham's address — SiteSettings.contact.email (dashboard-driven). */
  ownerEmail: string
  channels: { whatsappUrl: string; email: string }
}

export type ContactEmailResult = {
  notificationDelivered: boolean
  autoReplyDelivered: boolean
}

export async function sendContactEmails(
  payload: Payload,
  input: ContactEmailInput,
): Promise<ContactEmailResult> {
  if (process.env.NODE_ENV === 'production' && !process.env.RESEND_API_KEY?.trim()) {
    console.error('contact email failed honestly: RESEND_API_KEY is not configured in production')
    return { notificationDelivered: false, autoReplyDelivered: false }
  }

  const locale: EmailLocale = input.locale
  const submittedAt = new Date().toISOString()

  const autoReplyHtml = await render(
    <ContactAutoReplyEmail
      locale={locale}
      name={input.name}
      responsePromise={input.responsePromise}
      channels={input.channels}
    />,
  )

  // Independent attempts: whatever happens to one must not stop the other.
  let autoReplyDelivered = false
  try {
    await payload.sendEmail({
      to: input.email,
      subject: contactAutoReplySubject(locale, input.responsePromise),
      html: autoReplyHtml,
    })
    autoReplyDelivered = true
  } catch (error) {
    console.error('contact auto-reply could not be sent:', error instanceof Error ? error.message : error)
  }

  // Render the notification after the auto-reply attempt so a failed
  // auto-reply accurately sets the warning note in the owner email.
  const notificationHtml = await render(
    <ContactNotificationEmail
      locale={locale}
      name={input.name}
      email={input.email}
      company={input.company || undefined}
      intent={input.intent}
      message={input.message}
      submittedAt={submittedAt}
      autoReplyDelivered={autoReplyDelivered}
    />,
  )

  let notificationDelivered = false
  try {
    await payload.sendEmail({
      to: input.ownerEmail,
      subject: contactNotificationSubject(locale, input.intent, input.name),
      html: notificationHtml,
      replyTo: input.email,
    })
    notificationDelivered = true
  } catch (error) {
    console.error(
      'contact notification could not be sent:',
      error instanceof Error ? error.message : error,
    )
  }

  return { notificationDelivered, autoReplyDelivered }
}

/** Re-render the notification with the warning note when only the auto-reply failed. */
export async function renderNotificationWithNote(
  input: ContactEmailInput,
): Promise<string> {
  return render(
    <ContactNotificationEmail
      locale={input.locale}
      name={input.name}
      email={input.email}
      company={input.company || undefined}
      intent={input.intent}
      message={input.message}
      submittedAt={new Date().toISOString()}
      autoReplyDelivered={false}
    />,
  )
}
