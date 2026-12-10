/**
 * Password-reset email (T058): a bilingual EN/AR (Egyptian Arabic, RTL) template for
 * Payload's `auth.forgotPassword.generateEmailHTML/generateEmailSubject`, chosen by
 * the owner's `preferredAdminLanguage`. The token in the link is single-use and lives
 * one hour (`auth.forgotPassword.expiration` in Users.ts).
 *
 * Also `withBilingualSendFailure` (T058 edge case): when the email provider fails —
 * e.g. Resend's free tier is exhausted — the raw provider error would surface in the
 * dashboard as an opaque English string. The wrapper rethrows it as an APIError with
 * a clear bilingual message, which Payload's REST error handler shows on screen.
 */
import { APIError, type EmailAdapter, type PayloadRequest, type SendEmailOptions } from 'payload'

type AdminLanguage = 'en' | 'ar'

const STRINGS = {
  en: {
    subject: 'Reset your dashboard password',
    heading: 'Reset your password',
    greeting: 'Hi Adham,',
    body: 'You asked to reset the password of your dashboard account. This link works once and expires in one hour:',
    button: 'Choose a new password',
    fallback: 'If the button does not open, copy this link into your browser:',
    ignore: 'If you did not ask for this, you can ignore this email — nothing changes.',
  },
  ar: {
    subject: 'إعادة تعيين كلمة سر لوحة التحكم',
    heading: 'إعادة تعيين كلمة السر',
    greeting: 'أهلاً يا أدهم،',
    body: 'طلبت إعادة تعيين كلمة سر حسابك في لوحة التحكم. اللينك ده بيشتغل مرة واحدة وبيفضل صالح ساعة واحدة:',
    button: 'اختار كلمة سر جديدة',
    fallback: 'لو الزرار مش بيفتح، انسخ اللينك ده وحطه في المتصفح:',
    ignore: 'لو انت مطلبتش ده، ممكن تتجاهل الإيميل ده — مش هيحصل أي تغيير.',
  },
} as const

/** What Payload passes to the generateEmail* functions (all optional in its type). */
export type ResetEmailArgs = {
  req?: PayloadRequest | null
  token?: string | null
  user?: { preferredAdminLanguage?: string | null } | null
}

/** The email language: the account preference, defaulting to English. */
export function resetEmailLanguage(
  user: { preferredAdminLanguage?: string | null } | null | undefined,
): AdminLanguage {
  return user?.preferredAdminLanguage === 'ar' ? 'ar' : 'en'
}

/** The full reset URL: the admin reset route with the one-time token. */
export function resetPasswordUrl(req: PayloadRequest, token: string): string {
  const config = req.payload.config
  // Same origin resolution Payload's own reset email uses: serverURL, else the
  // request's protocol + host.
  let origin = config.serverURL || ''
  if (!origin) {
    try {
      const host = req.headers?.get('host')
      if (host && req.url) {
        origin = `${new URL(req.url).protocol}//${host}`
      }
    } catch {
      // Malformed req.url — the link stays root-relative.
    }
  }
  return `${origin}${config.routes.admin}${config.admin.routes.reset}/${token}`
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

/** `auth.forgotPassword.generateEmailSubject` — bilingual by account preference. */
export function resetPasswordEmailSubject(args?: ResetEmailArgs): string {
  return STRINGS[resetEmailLanguage(args?.user)].subject
}

/** `auth.forgotPassword.generateEmailHTML` — bilingual, RTL for Arabic. */
export function resetPasswordEmailHTML(args?: ResetEmailArgs): string {
  const language = resetEmailLanguage(args?.user)
  const t = STRINGS[language]
  const token = args?.token ?? ''
  const url = escapeHtml(args?.req ? resetPasswordUrl(args.req, token) : token)
  return `<!doctype html>
<html lang="${language}" dir="${language === 'ar' ? 'rtl' : 'ltr'}">
  <body style="margin:0;padding:24px;background:#f4f1ea;font-family:system-ui,sans-serif;color:#1f1a15;">
    <div style="max-width:520px;margin:0 auto;background:#fffdfa;border:1px solid #e5ded2;border-radius:12px;padding:32px;">
      <h1 style="margin:0 0 16px;font-size:20px;">${t.heading}</h1>
      <p style="margin:0 0 16px;">${t.greeting}</p>
      <p style="margin:0 0 24px;">${t.body}</p>
      <p style="margin:0 0 24px;">
        <a href="${url}" style="display:inline-block;min-height:44px;padding:12px 24px;background:#8a5a2b;color:#fffdfa;border-radius:8px;text-decoration:none;font-weight:600;">${t.button}</a>
      </p>
      <p style="margin:0 0 8px;font-size:13px;color:#5c5348;">${t.fallback}</p>
      <p style="margin:0 0 24px;font-size:13px;word-break:break-all;"><a href="${url}">${url}</a></p>
      <p style="margin:0;font-size:13px;color:#5c5348;">${t.ignore}</p>
    </div>
  </body>
</html>`
}

/** The bilingual message a failed email send surfaces in the dashboard (T058). */
const SEND_FAILED = {
  en: 'The reset email could not be sent. Check the email provider (Resend free-tier limit?) and try again.',
  ar: 'مقدرناش نبعت إيميل إعادة التعيين. اتأكد من مزوّد الإيميل (حد الرخصة المجانية بتاعة Resend؟) وجرّب تاني.',
}

/**
 * Wrap an email adapter factory so a failed send rethrows as an APIError with a
 * clear bilingual message instead of the raw provider error (which Payload would
 * otherwise show as-is). Payload invokes the factory itself with `{ payload }`, so
 * the wrapper builds the instance and only replaces `sendEmail`. The original cause
 * travels inside the message — never the email body, because the body carries the
 * one-time reset link.
 */
export function withBilingualSendFailure(factory: EmailAdapter): EmailAdapter {
  return (adapterArgs) => {
    const instance = factory(adapterArgs)
    return {
      ...instance,
      sendEmail: async (message: SendEmailOptions) => {
        try {
          return await instance.sendEmail(message)
        } catch (error) {
          const cause = error instanceof Error ? error.message : 'unknown error'
          throw new APIError(`${SEND_FAILED.en} — ${SEND_FAILED.ar} (${cause})`, 502)
        }
      },
    }
  }
}
