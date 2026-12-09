import type { FieldHook, TextFieldSingleValidation } from 'payload'

/**
 * SiteSettings format validators and save hooks (T041, FR-012 / FR-014).
 *
 * Pure functions usable as Payload `validate` callbacks. Messages are plain, bilingual
 * (EN + Egyptian Arabic) and picked with `req.i18n.language` — the same style as
 * bilingualText.ts — so the dashboard always says what to fix instead of a generic error.
 */

/** The validation context Payload passes as the second argument of every `validate`. */
type ValidationArgs = Parameters<TextFieldSingleValidation>[1]

type Message = { en: string; ar: string }

/** Admin UI language of the current save ('en' when the local API has no request i18n). */
const uiLanguage = (args?: ValidationArgs): 'en' | 'ar' =>
  args?.req?.i18n?.language === 'ar' ? 'ar' : 'en'

const say = (message: Message, lang: 'en' | 'ar'): string =>
  lang === 'ar' ? message.ar : message.en

/** Empty means undefined, null, '' or whitespace-only. Optional fields treat it as unset. */
const isEmpty = (value: unknown): boolean =>
  value === undefined ||
  value === null ||
  (typeof value === 'string' && value.trim() === '')

// Basic RFC 5322 shape (data-model.md §1): exactly one @, no whitespace, a dot in the domain.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
// E.164 (data-model.md §1): + then 8-15 digits, first digit 1-9. Example: +201031445949.
const PHONE_RE = /^\+[1-9]\d{7,14}$/
// GitHub usernames are letters, digits and hyphens.
const GITHUB_USER_RE = /^[A-Za-z0-9-]+$/

const MESSAGES = {
  emailRequired: {
    en: 'Add an email address.',
    ar: 'لازم تكتب الإيميل.',
  },
  emailInvalid: {
    en: 'Enter a valid email address, like name@example.com.',
    ar: 'اكتب إيميل بصيغة صحيحة، زي name@example.com.',
  },
  phoneRequired: {
    en: 'Add a phone number.',
    ar: 'لازم تكتب رقم الموبايل.',
  },
  phoneInvalid: {
    en: 'Use the international format, like +201031445949.',
    ar: 'اكتب الرقم بالصيغة الدولية، زي +201031445949.',
  },
  linkedin: {
    en: 'Use a LinkedIn profile link, like https://www.linkedin.com/in/username.',
    ar: 'استخدم لينك لينكدإن زي https://www.linkedin.com/in/username',
  },
  github: {
    en: 'Use a GitHub profile link, like https://github.com/username.',
    ar: 'استخدم لينك GitHub زي https://github.com/username',
  },
  facebook: {
    en: 'Use a Facebook link, like https://www.facebook.com/username.',
    ar: 'استخدم لينك فيسبوك زي https://www.facebook.com/username',
  },
  instagram: {
    en: 'Use an Instagram link, like https://www.instagram.com/username.',
    ar: 'استخدم لينك انستجرام زي https://www.instagram.com/username',
  },
} satisfies Record<string, Message>

/** `contact.email` (FR-012): required, one @, no spaces, dot in the domain. */
export const validateEmail: TextFieldSingleValidation = (value, args) => {
  const lang = uiLanguage(args)
  if (isEmpty(value)) return say(MESSAGES.emailRequired, lang)
  if (typeof value !== 'string' || !EMAIL_RE.test(value)) {
    return say(MESSAGES.emailInvalid, lang)
  }
  return true
}

/** `contact.phone` (FR-012): required E.164, e.g. +201031445949. */
export const validatePhone: TextFieldSingleValidation = (value, args) => {
  const lang = uiLanguage(args)
  if (isEmpty(value)) return say(MESSAGES.phoneRequired, lang)
  if (typeof value !== 'string' || !PHONE_RE.test(value)) {
    return say(MESSAGES.phoneInvalid, lang)
  }
  return true
}

export type SocialKind = 'linkedin' | 'github' | 'facebook' | 'instagram'

type SocialRule = {
  /** Hostname the link must sit on; `new URL()` lowercases hostnames for us. */
  host: RegExp
  /**
   * `exactlyOne` = github.com/<user> (one segment); `atLeastOne` = a profile path after the
   * host, so a bare domain is rejected.
   */
  path: 'exactlyOne' | 'atLeastOne'
  /** Segment charset (GitHub usernames only; other networks accept any profile path). */
  segment?: RegExp
  message: Message
}

const SOCIAL_RULES: Record<SocialKind, SocialRule> = {
  linkedin: {
    host: /^(www\.)?linkedin\.com$/,
    path: 'atLeastOne',
    message: MESSAGES.linkedin,
  },
  github: {
    host: /^github\.com$/,
    path: 'exactlyOne',
    segment: GITHUB_USER_RE,
    message: MESSAGES.github,
  },
  facebook: {
    host: /^(www\.)?facebook\.com$/,
    path: 'atLeastOne',
    message: MESSAGES.facebook,
  },
  instagram: {
    host: /^(www\.)?instagram\.com$/,
    path: 'atLeastOne',
    message: MESSAGES.instagram,
  },
}

/**
 * Social links (FR-012 / FR-014): optional — empty is valid and hides the link from the
 * site. Anything else must be an `https://` link on the network's own host with a profile
 * path. Parsed with `new URL()` (one shape, no mega-regex).
 */
export function validateSocialUrl(kind: SocialKind): TextFieldSingleValidation {
  return (value, args) => {
    if (isEmpty(value)) return true
    const lang = uiLanguage(args)
    const rule = SOCIAL_RULES[kind]

    let url: URL
    try {
      url = new URL(String(value))
    } catch {
      return say(rule.message, lang)
    }
    if (url.protocol !== 'https:' || !rule.host.test(url.hostname)) {
      return say(rule.message, lang)
    }

    const segments = url.pathname.split('/').filter(Boolean)
    const pathOk =
      rule.path === 'exactlyOne'
        ? segments.length === 1 && (rule.segment?.test(segments[0] ?? '') ?? true)
        : segments.length > 0
    return pathOk ? true : say(rule.message, lang)
  }
}

/** Field hook for `contact.email` (data-model.md §1): stored trimmed and lowercased. */
export const lowercaseTrim: FieldHook = ({ value }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value

/** Field hook for social links: trim on save so "   " is stored as '' (link hidden). */
export const trimToEmpty: FieldHook = ({ value }) =>
  typeof value === 'string' ? value.trim() : value
