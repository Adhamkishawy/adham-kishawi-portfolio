import type { Field, TextFieldSingleValidation } from 'payload'

/**
 * A bilingual text field stored as an explicit `{ en, ar }` pair (research.md §4).
 *
 * Why not `localized: true`? Payload only checks `required` for the locale being saved, so a
 * save with Arabic missing could slip through. Explicit pairs guarantee FR-011: the save is
 * blocked and the error names the missing language.
 *
 * Constraints come from data-model.md (e.g. `SiteSettings.ownerName` ≤ 80, required).
 */
type Labels = { en: string; ar: string }

export type BilingualTextOptions = {
  name: string
  label: Labels
  maxLength: number
  /**
   * - `both`: both languages are always required.
   * - `bothIfAny`: optional, but if either language is filled the other one is required
   *   (data-model.md `SiteSettings.availability.note`).
   * - `bothOnPublish`: a draft may stay empty or single-language, but publishing
   *   (`data.status === 'published'`) requires both (data-model.md §1.2, FR-018).
   * - `bothIfAnyOnPublish`: optional overall; once published, a filled language
   *   forces the other one to be filled too.
   */
  required: 'both' | 'bothIfAny' | 'bothOnPublish' | 'bothIfAnyOnPublish'
  textarea?: boolean
  description?: Labels
}

const LANGUAGE_NAMES = {
  en: { en: 'English', ar: 'الإنجليزي' },
  ar: { en: 'Arabic', ar: 'العربي' },
} as const

type Lang = keyof typeof LANGUAGE_NAMES

function missingMessage(missing: Lang, uiLanguage: string): string {
  const name = LANGUAGE_NAMES[missing]
  return uiLanguage === 'ar'
    ? `اكتب النص ${name.ar} كمان. الحقل ده لازم يبقى باللغتين.`
    : `Add the ${name.en} text too. This field needs both languages.`
}

function tooLongMessage(max: number, uiLanguage: string): string {
  return uiLanguage === 'ar'
    ? `النص أطول من ${max} حرف.`
    : `Keep this under ${max} characters.`
}

const isFilled = (v: unknown): boolean => typeof v === 'string' && v.trim().length > 0

function makeValidate(
  lang: Lang,
  opts: BilingualTextOptions,
): TextFieldSingleValidation {
  const other: Lang = lang === 'en' ? 'ar' : 'en'
  return (value, { data, siblingData, req }) => {
    const ui = req?.i18n?.language ?? 'en'
    const self = isFilled(value)
    const sibling = isFilled((siblingData as Record<string, unknown> | undefined)?.[other])
    // Publish-gated modes (FR-018): drafts may stay partial, publishing cannot.
    const published = (data as Record<string, unknown> | undefined)?.status === 'published'

    if (self && typeof value === 'string' && value.length > opts.maxLength) {
      return tooLongMessage(opts.maxLength, ui)
    }
    const mustBeFilled =
      opts.required === 'both' ||
      (opts.required === 'bothIfAny' && sibling) ||
      (opts.required === 'bothOnPublish' && published) ||
      (opts.required === 'bothIfAnyOnPublish' && published && sibling)
    if (!self && mustBeFilled) {
      return missingMessage(lang, ui)
    }
    return true
  }
}

export function bilingualText(opts: BilingualTextOptions): Field {
  const sub = (lang: Lang): Field => {
    const common = {
      name: lang,
      label: { en: LANGUAGE_NAMES[lang].en, ar: LANGUAGE_NAMES[lang].ar },
      admin: { rtl: lang === 'ar', width: '50%' },
    }
    // `required` would show Payload's generic message; our validator names the missing language.
    const validate = makeValidate(lang, opts)
    return opts.textarea
      ? { ...common, type: 'textarea', validate: validate as never }
      : { ...common, type: 'text', validate }
  }

  return {
    name: opts.name,
    type: 'group',
    label: opts.label,
    admin: opts.description ? { description: opts.description } : undefined,
    fields: [{ type: 'row', fields: [sub('en'), sub('ar')] }],
  }
}
