import type { Field, GlobalConfig, PayloadRequest } from 'payload'

import { ownerVerified } from '../auth/require-2fa'
import { bilingualText } from '../fields/bilingualText'
import { makeRevalidateGlobalHook } from '../hooks/revalidateContent'

const ROUTE_OPTIONS = [
  { value: '/work', label: { en: 'Selected work (/work)', ar: 'الأعمال (/work)' } },
  { value: '/resume', label: { en: 'Resume / CV (/resume)', ar: 'السيرة الذاتية (/resume)' } },
  { value: '/services', label: { en: 'Services (/services)', ar: 'الخدمات (/services)' } },
  { value: '/contact', label: { en: 'Contact (/contact)', ar: 'التواصل (/contact)' } },
  { value: '/about', label: { en: 'About (/about)', ar: 'عني (/about)' } },
  { value: '/faq', label: { en: 'FAQ (/faq)', ar: 'الأسئلة الشائعة (/faq)' } },
] as const

const verifiedOnly = async ({ req }: { req: PayloadRequest }) => ownerVerified({ req })

function branchFields(defaultPrimary: string, defaultSecondary: string): Field[] {
  return [
    bilingualText({
      name: 'chipLabel',
      label: { en: 'Choice button label', ar: 'عنوان الاختيار' },
      maxLength: 48,
      required: 'both',
    }),
    bilingualText({
      name: 'reply',
      label: { en: 'Reply', ar: 'رد المساعد' },
      maxLength: 260,
      required: 'both',
      textarea: true,
    }),
    {
      type: 'row',
      fields: [
        bilingualText({
          name: 'primaryLabel',
          label: { en: 'Primary link label', ar: 'نص اللينك الأساسي' },
          maxLength: 48,
          required: 'both',
        }),
        {
          name: 'primaryHref',
          type: 'select',
          required: true,
          defaultValue: defaultPrimary,
          label: { en: 'Primary destination', ar: 'وجهة اللينك الأساسي' },
          options: [...ROUTE_OPTIONS],
          admin: { width: '50%' },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        bilingualText({
          name: 'secondaryLabel',
          label: { en: 'Secondary link label', ar: 'نص اللينك الثانوي' },
          maxLength: 48,
          required: 'both',
        }),
        {
          name: 'secondaryHref',
          type: 'select',
          required: true,
          defaultValue: defaultSecondary,
          label: { en: 'Secondary destination', ar: 'وجهة اللينك الثانوي' },
          options: [...ROUTE_OPTIONS],
          admin: { width: '50%' },
        },
      ],
    },
  ]
}

/**
 * Dashboard-driven copy for the Feature 007 corner companion dock + branching tour
 * (constitution Principle III; `docs/rnd/00-decisions.md` §3 & §7).
 */
export const CompanionTour: GlobalConfig = {
  slug: 'companion-tour',
  label: { en: 'Companion tour', ar: 'جولة المساعد' },
  access: {
    read: verifiedOnly,
    update: verifiedOnly,
  },
  hooks: {
    afterChange: [makeRevalidateGlobalHook(['companion-tour'])],
  },
  fields: [
    bilingualText({
      name: 'greeting',
      label: { en: 'Opening greeting', ar: 'التحية الافتتاحية' },
      maxLength: 200,
      required: 'both',
      textarea: true,
    }),
    {
      type: 'group',
      name: 'routeHints',
      label: { en: 'Per-page contextual hints', ar: 'تلميحات حسب الصفحة' },
      fields: [
        bilingualText({
          name: 'work',
          label: { en: 'Work page hint', ar: 'تلميح صفحة الأعمال' },
          maxLength: 160,
          required: 'bothIfAny',
        }),
        bilingualText({
          name: 'about',
          label: { en: 'About page hint', ar: 'تلميح صفحة عني' },
          maxLength: 160,
          required: 'bothIfAny',
        }),
        bilingualText({
          name: 'services',
          label: { en: 'Services page hint', ar: 'تلميح صفحة الخدمات' },
          maxLength: 160,
          required: 'bothIfAny',
        }),
        bilingualText({
          name: 'contact',
          label: { en: 'Contact page hint', ar: 'تلميح صفحة التواصل' },
          maxLength: 160,
          required: 'bothIfAny',
        }),
      ],
    },
    {
      type: 'group',
      name: 'hiring',
      label: { en: 'Branch 1 — Hiring / Team role', ar: 'المسار ١ — التوظيف' },
      fields: branchFields('/work', '/resume'),
    },
    {
      type: 'group',
      name: 'client',
      label: { en: 'Branch 2 — Client project', ar: 'المسار ٢ — مشروع فريلانس' },
      fields: branchFields('/services', '/contact'),
    },
    {
      type: 'group',
      name: 'browsing',
      label: { en: 'Branch 3 — Just exploring', ar: 'المسار ٣ — بتصفح بس' },
      fields: branchFields('/about', '/work'),
    },
    {
      type: 'group',
      name: 'reactions',
      label: { en: 'Ambient reactions & FAQ bridge', ar: 'ردود تفاعلية ورابط الأسئلة' },
      fields: [
        bilingualText({
          name: 'nightHint',
          label: { en: 'Lamp-on (night) line', ar: 'جملة الوضع الليلي' },
          maxLength: 140,
          required: 'both',
        }),
        bilingualText({
          name: 'askTeaser',
          label: { en: 'FAQ prompt line', ar: 'سطر رابط الأسئلة الشائعة' },
          maxLength: 160,
          required: 'both',
        }),
        bilingualText({
          name: 'throwAngry',
          label: { en: 'Reaction when tossed', ar: 'رد لما يترمي بالماوس' },
          maxLength: 120,
          required: 'both',
        }),
        bilingualText({
          name: 'dustOff',
          label: { en: 'Reaction while dusting off', ar: 'رد وهو بينفّض هدومه' },
          maxLength: 120,
          required: 'both',
        }),
        bilingualText({
          name: 'yawnNight',
          label: { en: 'Reaction on Lamp-on night switch', ar: 'رد لما النور يتطفي ليل' },
          maxLength: 120,
          required: 'both',
        }),
        bilingualText({
          name: 'shadesOn',
          label: { en: 'Reaction when wearing sunglasses in daylight', ar: 'رد لما يلبس النظارة الصبح' },
          maxLength: 120,
          required: 'both',
        }),
      ],
    },
  ],
}
