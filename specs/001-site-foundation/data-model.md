# Data Model: Site Foundation (001)

Source of requirements: [spec.md](spec.md). Locales: `en` (default for non-Arabic browsers), `ar` (RTL).
"Localized" means the field stores one value per locale. In SiteSettings each localized field is an explicit **pair** of sub-fields `{ en, ar }`, and both are required, so a save with one language missing is blocked and the missing one is named (FR-011). There is no silent fallback on the public site. See research.md §4.

## 1. SiteSettings (single global record)

The one site-wide record. It is edited in the dashboard and read by every public page (FR-006, FR-010).

| Field | Type | Localized | Required | Validation / notes | FR |
|---|---|---|---|---|---|
| `ownerName` | text (≤ 80) | ✅ | ✅ | — | FR-006, FR-010 |
| `ownerRole` | text (≤ 80) | ✅ | ✅ | e.g. "Web Developer" / "مطوّر ويب" | FR-006 |
| `ownerIntro` | textarea (≤ 280) | ✅ | ✅ | Short line on the home page | FR-006 |
| `contact.email` | email | — | ✅ | RFC 5322 basic check, lowercase | FR-012 |
| `contact.phone` | text | — | ✅ | E.164: `^\+[1-9]\d{7,14}$` (e.g. `+201031445949`) | FR-012 |
| `contact.whatsappPrefill` | text (≤ 160) | ✅ | ✅ | Pre-written WhatsApp message | FR-007 |
| `social.linkedin` | url | — | ❌ | `https://(www.)?linkedin.com/...` | FR-012, FR-014 |
| `social.github` | url | — | ❌ | `https://github.com/<user>` | FR-012, FR-014 |
| `social.facebook` | url | — | ❌ | `https://(www.)?facebook.com/...` | FR-014 |
| `social.instagram` | url | — | ❌ | `https://(www.)?instagram.com/...` | FR-014 |
| `availability.status` | enum `available` \| `limited` \| `unavailable` | — | ✅ | default `available` | FR-010 (US2-4) |
| `availability.note` | text (≤ 120) | ✅ | ❌ (if set, both locales required) | e.g. "From January 2027" | FR-010 |
| `activeSeason` | enum `default` \| `winter` \| `spring` \| `summer` \| `autumn` | — | ✅ | default `default`; seeded `winter` | FR-015 |
| `updatedAt` | timestamp | — | auto | Drives cache revalidation | FR-013 |

**Derived (not stored):**
- WhatsApp link = `https://wa.me/<phone without +>?text=<urlencoded whatsappPrefill[locale]>` (FR-007).
- A social link is rendered only if non-empty (FR-014).

**Lifecycle:**
- Created once by the seed (FR-021). If the record already exists, the seed is a no-op.
- Every save:
  1. Validation runs.
  2. The record is persisted.
  3. Public pages tagged `site-settings` are revalidated (FR-013).

## 2. OwnerAccount (dashboard user, exactly one)

| Field | Type | Notes | FR |
|---|---|---|---|
| `email` | email, unique | Owner email. Reset links are sent only here | FR-016, FR-018 |
| `password` | hash | Managed by the auth system. Never readable | FR-020 |
| `preferredAdminLanguage` | enum `en` \| `ar` | Dashboard UI language, default `en`. Saved on the account and copied to the admin language cookie at login/change (research §4) | FR-010a |
| `twoFactor.enabled` | boolean | Must be `true` before the account can reach any dashboard data | FR-016a |
| `twoFactor.secret` | encrypted text | TOTP secret, encrypted at rest with a server secret. Hidden from the API | FR-016a, FR-020 |
| `twoFactor.backupCodes[]` | `{ hash, usedAt? }` × 10 | 10 random codes of 10 characters (≥ 50 bits each), stored as SHA-256 hashes and shown in plain text once at setup | FR-016a |
| `twoFactor.lastUsedStep` | integer | Rejects reuse of the same TOTP code inside its time window | FR-016a |
| `loginAttempts` | integer | Counts wrong passwords **and** wrong codes | FR-017 |
| `lockUntil` | timestamp? | Set for 15 min (`lockTime: 900000`) after 5 consecutive failures | FR-017 |
| `resetPasswordToken` / `resetPasswordExpiration` | hash / timestamp | Single use, ≤ 1 h | FR-018 |

## 2a. AuthEvent (append-only log)

| Field | Type | Notes | FR |
|---|---|---|---|
| `type` | enum `login-failed-password` \| `login-failed-code` \| `locked` \| `login-ok` \| `backup-code-used` \| `password-reset-requested` | — | FR-017 |
| `at` | timestamp | — | FR-017 |
| `ipHash` | text | SHA-256 of IP + server salt. No raw IP is stored | FR-017 |

Only the owner can read it, and nobody can edit it. Entries are kept for 90 days.

**Invariants:**
- Exactly one OwnerAccount exists. Creation is blocked after the first account; there is no public registration (FR-016).
- Disabling or re-enrolling two-step verification requires a fully authenticated session (password + code) (FR-016a).

**Login state machine:**
```text
[anonymous] --password ok--> [password-verified, 5 min window] --TOTP ok | unused backup code--> [authenticated]
     |                                   |--code wrong--> loginAttempts++ ; 5 fails → [locked ≥15 min]
     |--password wrong--> loginAttempts++ ; 5 fails → [locked ≥15 min]
[authenticated] --backup code used--> prompt to re-enroll authenticator
[locked] --lockUntil passed--> [anonymous]
```

## 3. VisitorPreferences (client-side only)

These are stored on the visitor's device. Nothing goes to the server except the cookies the server needs to render the right first paint.

| Key | Storage | Values | Purpose | FR |
|---|---|---|---|---|
| `NEXT_LOCALE` | first-party cookie, 1 year (`localeCookie.maxAge`), `SameSite=Lax` | `en` \| `ar` | Remembered language. Overrides `Accept-Language` detection | FR-002 |
| `appearance` | `localStorage` | `day` \| `night` | Remembered appearance, read by the inline head script before paint. Absent → follow `prefers-color-scheme`. Not a cookie, because cached pages can't vary per visitor (research §6) | FR-023 |

If storage is blocked, defaults apply with no errors (edge case).

## 4. Enumerations (shared vocabulary)

| Name | Values | Labels (en / ar) |
|---|---|---|
| Locale | `en`, `ar` | English / العربية |
| Appearance | `day`, `night` | Daylight / النهار · Lamp-on / اللمبة والعة |
| Season | `default`, `winter`, `spring`, `summer`, `autumn` | Default / افتراضي · Winter / شتا · Spring / ربيع · Summer / صيف · Autumn / خريف |
| Availability | `available`, `limited`, `unavailable` | Available / متاح · Limited / متاح بشكل محدود · Not available / غير متاح |

## 5. Seed data

Source: `content/seed/site-settings.json`. These keys map onto SiteSettings. The seed adds the bilingual `ownerIntro` and the availability defaults, which are missing from the file and will be filled during implementation with Adham's approval.
