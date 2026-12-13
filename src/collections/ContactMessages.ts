import type { CollectionConfig, PayloadRequest } from 'payload'

import { ownerVerified } from '../auth/require-2fa'
import { trimToEmpty, validateEmail, lowercaseTrim } from '../fields/validators'

/**
 * US2 (T022): opening a message in the admin marks it read — the edit view's
 * single-doc GET is discriminated from the list view by the trailing id in the
 * request URL, so browsing the inbox never marks everything read. Fire and
 * forget: a failed mark never blocks reading.
 */
async function markReadOnOpen(args: {
  req: PayloadRequest
  doc: Record<string, unknown>
  findMany?: boolean
}): Promise<void> {
  const { req, doc, findMany } = args
  const url = req.url ?? ''
  const isSingleDocFetch =
    findMany === false || /\/(?:admin\/collections|api)\/contact-messages\/\d+/.test(url)
  const alreadyRead = Boolean(doc.readAt)
  const id = typeof doc.id === 'number' ? doc.id : null
  if (!isSingleDocFetch || !req.user || alreadyRead || id === null) return
  const now = new Date().toISOString()
  try {
    await req.payload.update({
      collection: 'contact-messages',
      id,
      overrideAccess: true,
      data: { readAt: now },
    })
    doc.readAt = now
  } catch {
    // Reading must never fail because the mark did.
  }
}

/**
 * The durable system of record for contact-form submissions (004 data-model.md
 * §1): saved BEFORE any email is attempted (FR-003), admin-only, honest empty
 * state (US2/AC3). Rows are created exclusively by the server action through
 * the local API with `overrideAccess` — REST creation stays closed.
 */

// FR-016a / data-model.md §1: reading, updating and deleting need the fully
// verified owner session (password + 2FA code).
const verifiedOnly = async ({ req }: { req: PayloadRequest }) => ownerVerified({ req })

export const ContactMessages: CollectionConfig = {
  slug: 'contact-messages',
  defaultSort: '-createdAt',
  labels: {
    singular: { en: 'Contact message', ar: 'رسالة تواصل' },
    plural: { en: 'Contact messages', ar: 'رسائل التواصل' },
  },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'email', 'intent', 'locale', 'createdAt', 'deliveryStatus', 'readAt'],
    description: {
      en: 'Every contact-form submission, saved before email delivery. Newest first; the honest empty list means no messages yet.',
      ar: 'كل رسائل فورم التواصل، بتتخزن قبل أي محاولة إيميل. الأحدث أولًا؛ القائمة الفاضية معناها مفيش رسائل لسه.',
    },
  },
  access: {
    read: verifiedOnly,
    // Rows are only ever created by the server action (local API,
    // overrideAccess) — REST creation stays closed (data-model.md §1).
    create: () => false,
    update: verifiedOnly,
    delete: verifiedOnly,
  },
  hooks: {
    afterRead: [
      async ({ req, doc, findMany }) => {
        await markReadOnOpen({ req, doc: doc as Record<string, unknown>, findMany })
      },
    ],
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      maxLength: 100,
      label: { en: 'Name', ar: 'الاسم' },
      hooks: { beforeValidate: [trimToEmpty] },
    },
    {
      name: 'email',
      type: 'text',
      required: true,
      maxLength: 254,
      label: { en: 'Email', ar: 'الإيميل' },
      // Same shape as SiteSettings.contact.email: text + our validator so the
      // bilingual message is the only one shown (see SiteSettings.ts note).
      validate: validateEmail,
      hooks: { beforeValidate: [lowercaseTrim] },
      admin: {
        autoComplete: 'off',
        components: {
          afterInput: ['/components/admin/ContactReplyLink#ContactReplyLink'],
        },
      },
    },
    {
      name: 'company',
      type: 'text',
      maxLength: 100,
      label: { en: 'Company / team', ar: 'الشركة / الجهة' },
      hooks: { beforeValidate: [trimToEmpty] },
    },
    {
      name: 'intent',
      type: 'select',
      required: true,
      label: { en: 'Intent', ar: 'سبب التواصل' },
      options: [
        { value: 'hiring', label: { en: 'Hiring', ar: 'توظيف' } },
        { value: 'freelance_project', label: { en: 'Freelance project', ar: 'مشروع فريلانس' } },
        { value: 'other', label: { en: 'Other', ar: 'شيء آخر' } },
      ],
    },
    {
      name: 'message',
      type: 'textarea',
      required: true,
      maxLength: 2000,
      label: { en: 'Message', ar: 'الرسالة' },
    },
    {
      name: 'locale',
      type: 'select',
      required: true,
      label: { en: 'Submission locale', ar: 'لغة الرسالة' },
      options: [
        { value: 'en', label: { en: 'English', ar: 'الإنجليزية' } },
        { value: 'ar', label: { en: 'Arabic', ar: 'العربية' } },
      ],
    },
    {
      // US2: null = unread; set automatically on first admin open (T022).
      name: 'readAt',
      type: 'date',
      label: { en: 'Read at', ar: 'وقت القراءة' },
      admin: {
        date: { pickerAppearance: 'dayAndTime' },
        description: {
          en: 'Empty means unread.',
          ar: 'الفاضي معناه غير مقروءة.',
        },
      },
    },
    {
      name: 'deliveryStatus',
      type: 'select',
      required: true,
      defaultValue: 'not_attempted',
      label: { en: 'Email delivery', ar: 'حالة الإيميل' },
      admin: {
        readOnly: true,
        position: 'sidebar',
        description: {
          en: 'Set by the system after the single send attempt — no retries in v1.',
          ar: 'بيتحدد تلقائيًا بعد محاولة الإرسال الوحيدة — مفيش إعادة محاولة في النسخة الأولى.',
        },
      },
      options: [
        { value: 'not_attempted', label: { en: 'Not attempted', ar: 'لم تُحاول' } },
        { value: 'sent', label: { en: 'Sent', ar: 'أُرسلت' } },
        { value: 'not_delivered', label: { en: 'Not delivered', ar: 'لم تُرسل' } },
      ],
    },
    {
      // Audit trail (spec entity parity): only saved rows exist, and a saved
      // row always passed the challenge — recorded once, never edited.
      name: 'verifiedVia',
      type: 'select',
      required: true,
      defaultValue: 'turnstile',
      label: { en: 'Verified via', ar: 'التحقق عبر' },
      admin: { readOnly: true, position: 'sidebar' },
      options: [{ value: 'turnstile', label: { en: 'Turnstile', ar: 'Turnstile' } }],
    },
  ],
}
