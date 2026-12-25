import type { ArrayFieldValidation, FieldHook, TextFieldSingleValidation } from 'payload'
import { array as validateArray } from 'payload/shared'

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
const uiLanguage = (args?: Pick<ValidationArgs, 'req'>): 'en' | 'ar' =>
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

// --- Feature 002 shared content validators (T007, data-model.md §1.3) ---

// Lowercase ASCII kebab-case (data-model.md §1.3): `nextjs`, `crm-dashboard`, `proj-2`.
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
// Whitespace or C0 control chars + DEL: never acceptable inside a URL or asset path.
const UNSAFE_CHAR_RE = /[\s\u0000-\u001f\u007f]/
// Site-hosted asset path: one leading `/`, then plain path characters only.
const RELATIVE_ASSET_RE = /^\/[^\s?#]*$/

const CONTENT_MESSAGES = {
  decisionCount: {
    en: 'Add a second decision before publishing, or remove this one.',
    ar: 'ضيف قرار تاني قبل النشر، أو امسح القرار ده.',
  },
  slugRequired: {
    en: 'Add a slug.',
    ar: 'لازم تكتب الـ slug.',
  },
  slugInvalid: {
    en: 'Use lowercase English letters, numbers and single hyphens, like my-project.',
    ar: 'استخدم حروف إنجليزية صغيرة وأرقام وشرطة واحدة بين الكلمات، زي my-project.',
  },
  httpsUrl: {
    en: 'Use a secure link starting with https://',
    ar: 'استخدم لينك آمن يبدأ بـ https://',
  },
  assetRef: {
    en: 'Use a file path starting with / or a secure https:// link.',
    ar: 'استخدم مسار ملف يبدأ بـ / أو لينك آمن يبدأ بـ https://',
  },
  altPair: {
    en: 'Add alt text in both English and Arabic for this image.',
    ar: 'لازم تكتب النص البديل للصورة دي بالإنجليزي والعربي.',
  },
} satisfies Record<string, Message>

/** `slug` fields (data-model.md §1.3): required, lowercase ASCII kebab-case. */
export const validateSlug: TextFieldSingleValidation = (value, args) => {
  const lang = uiLanguage(args)
  if (isEmpty(value)) return say(CONTENT_MESSAGES.slugRequired, lang)
  if (typeof value !== 'string' || !SLUG_RE.test(value)) {
    return say(CONTENT_MESSAGES.slugInvalid, lang)
  }
  return true
}

/** Field hook for slug fields: stored trimmed and lowercased before validation. */
export const normalizeSlug: FieldHook = ({ value }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value

/** Parse a clean `https://` URL: no whitespace/control chars, https scheme, non-empty host. */
function parseHttpsUrl(value: string): URL | null {
  if (UNSAFE_CHAR_RE.test(value)) return null
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.hostname !== '' ? url : null
  } catch {
    return null
  }
}

/**
 * `liveUrl` / `repoUrl` (data-model.md §2.3): optional; when non-empty it must be a
 * secure `https://` URL.
 */
export const validateHttpsUrl: TextFieldSingleValidation = (value, args) => {
  if (isEmpty(value)) return true
  if (typeof value !== 'string' || !parseHttpsUrl(value)) {
    return say(CONTENT_MESSAGES.httpsUrl, uiLanguage(args))
  }
  return true
}

/**
 * Safe site-hosted path (data-model.md §1.3): starts with a single `/`, longer than
 * `/` alone, no `//`, no `..` segment, no backslash, whitespace, control chars, `?` or `#`.
 */
function isSafeRelativeAssetPath(value: string): boolean {
  return (
    value.length > 1 &&
    RELATIVE_ASSET_RE.test(value) &&
    !value.startsWith('//') &&
    !value.includes('\\') &&
    !value.split('/').includes('..')
  )
}

/**
 * `photoSrc` / `cvPdfEn` / `diagramSrc` / `visuals[].src` (data-model.md §1.3):
 * optional; either a site-hosted path like `/images/work/proj-1.webp` or a secure
 * `https://` URL. `http://`, `//evil.com`, `/../secret`, `javascript:` and `data:`
 * are all rejected.
 */
export const validateAssetRef: TextFieldSingleValidation = (value, args) => {
  if (isEmpty(value)) return true
  if (typeof value === 'string' && (isSafeRelativeAssetPath(value) || parseHttpsUrl(value))) {
    return true
  }
  return say(CONTENT_MESSAGES.assetRef, uiLanguage(args))
}

/**
 * Publish-gated required (data-model.md §1.2, e.g. `Projects.year`): drafts may
 * leave the field empty, publishing cannot.
 */
export function validateRequiredOnPublish(message: Message): TextFieldSingleValidation {
  return (value, args) => {
    if ((args?.data as Record<string, unknown> | undefined)?.status !== 'published') {
      return true
    }
    return isEmpty(value) ? say(message, uiLanguage(args)) : true
  }
}

/**
 * Case study decisions (spec 002 FR-007 part 4): the section is optional, but one
 * lone decision reads as an accident — publishing needs none, or 2 to 4. Payload's
 * own row rules run first; the admin form passes a row count instead of the rows.
 */
export const validateDecisionCount: ArrayFieldValidation = (value, args) => {
  const base = validateArray(value, args)
  if (base !== true) return base
  if ((args?.data as Record<string, unknown> | undefined)?.status !== 'published') return true
  const count = Array.isArray(value) ? value.length : Number(value ?? 0)
  return count === 1 ? say(CONTENT_MESSAGES.decisionCount, uiLanguage(args)) : true
}

export type AltPairOptions = {
  /**
   * Name of the paired `{ en, ar }` alt group sitting next to this validator's field
   * (`diagramAlt` for `Projects.diagramSrc`, `alt` for `Projects.visuals[].src`,
   * `photoAlt` for `AboutProfile.photoSrc`).
   */
  altField: string
  /**
   * Sibling select field naming the media kind (`visuals.kind`); rows whose kind is
   * set but differs from `requiredKind` (videos) need no alt text.
   */
  kindField?: string
  /** Kind value that carries alt text (`'image'`). */
  requiredKind?: string
  /**
   * Globals (`AboutProfile`) have no `status` to gate on: `'always'` enforces the
   * pair whenever the src is filled. Collections keep the default `'onPublish'`.
   */
  enforce?: 'onPublish' | 'always'
}

/**
 * Image alt pairing (FR-025, data-model.md §1.3). Attach to the image `src` field
 * (combine with `validateAssetRef` via {@link combineTextValidations}): once the src
 * is filled, the paired bilingual alt must be complete — on publish for collections,
 * always for globals.
 */
export function validateAltPairOnPublish(options: AltPairOptions): TextFieldSingleValidation {
  return (value, args) => {
    if (isEmpty(value)) return true // no media, no alt needed
    const siblings = args?.siblingData as Record<string, unknown> | undefined

    const kind = options.kindField === undefined ? undefined : siblings?.[options.kindField]
    if (options.requiredKind !== undefined && kind !== undefined && kind !== options.requiredKind) {
      return true // e.g. a video row: the caption covers description duties
    }

    if (options.enforce !== 'always') {
      if ((args?.data as Record<string, unknown> | undefined)?.status !== 'published') {
        return true // drafts may finish their alt text later (FR-018)
      }
    }

    const alt = siblings?.[options.altField] as Record<string, unknown> | undefined
    if (isEmpty(alt?.en) || isEmpty(alt?.ar)) {
      return say(CONTENT_MESSAGES.altPair, uiLanguage(args))
    }
    return true
  }
}

/**
 * Payload allows one `validate` per field; this runs several in order and returns the
 * first error — e.g. `visuals.src` = asset-ref format + paired-alt check.
 */
export function combineTextValidations(
  ...validations: TextFieldSingleValidation[]
): TextFieldSingleValidation {
  return (value, args) => {
    for (const validate of validations) {
      const result = validate(value, args)
      if (result !== true) return result
    }
    return true
  }
}
