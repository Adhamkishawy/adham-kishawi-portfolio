/**
 * Pure helpers for the About-page bookshelf ("My bookshelf / مكتبتي").
 *
 * PURE on purpose (no React, no Payload runtime): the `books` collection reads
 * the palette keys from here, the shelf component reads the colours and the
 * deterministic spine sizes, and the unit tests import everything directly.
 */

/**
 * Curated book-cloth tones. Each tone carries its own spine text colour; every
 * pair clears WCAG AA (4.5:1) — guarded by tests/unit/bookshelf.test.ts. The
 * spines are physical objects, so they keep the same colours in Daylight and
 * Lamp-on (the contrast never depends on the visitor's theme).
 */
export const SPINE_PALETTE = {
  oxblood: { label: { en: 'Oxblood', ar: 'نبيتي' }, cloth: '#6B2A2A', ink: '#F4EBDD' },
  forest: { label: { en: 'Forest green', ar: 'أخضر غامق' }, cloth: '#2F4A3A', ink: '#F1E9D8' },
  navy: { label: { en: 'Navy', ar: 'كحلي' }, cloth: '#253552', ink: '#F1EADB' },
  plum: { label: { en: 'Plum', ar: 'برقوقي' }, cloth: '#4E3350', ink: '#F3EADF' },
  teal: { label: { en: 'Deep teal', ar: 'تركواز غامق' }, cloth: '#1F4D52', ink: '#EFE8D6' },
  tobacco: { label: { en: 'Tobacco', ar: 'بني تبغ' }, cloth: '#5A3F2E', ink: '#F4EBDD' },
  slate: { label: { en: 'Slate', ar: 'رمادي أردوازي' }, cloth: '#3B4250', ink: '#F0EADF' },
  olive: { label: { en: 'Olive', ar: 'زيتوني' }, cloth: '#4C5130', ink: '#F2EBD9' },
  rust: { label: { en: 'Rust', ar: 'صدأ' }, cloth: '#843A22', ink: '#F6EEE2' },
  linen: { label: { en: 'Linen', ar: 'كتان' }, cloth: '#E4D8C1', ink: '#2A2118' },
  sand: { label: { en: 'Sand', ar: 'رملي' }, cloth: '#CDB68C', ink: '#261C12' },
} as const

export type SpineColor = keyof typeof SPINE_PALETTE

export const SPINE_COLORS = Object.keys(SPINE_PALETTE) as SpineColor[]

export const DEFAULT_SPINE_COLOR: SpineColor = 'tobacco'

export function isSpineColor(value: unknown): value is SpineColor {
  return typeof value === 'string' && Object.hasOwn(SPINE_PALETTE, value)
}

/** 32-bit FNV-1a: a tiny, stable hash so a spine never changes size between renders. */
export function hashSeed(seed: string): number {
  let hash = 0x811c9dc5
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return hash >>> 0
}

export type SpineSize = {
  /** Spine height in rem (fits the shelf row; never taller than SPINE_MAX_HEIGHT). */
  height: number
  /** Spine thickness in rem. */
  width: number
}

export const SPINE_MIN_HEIGHT = 12
export const SPINE_MAX_HEIGHT = 16.5
export const SPINE_MIN_WIDTH = 2.75
export const SPINE_MAX_WIDTH = 4

const round = (value: number) => Math.round(value * 100) / 100

/**
 * Deterministic, believable spine size from the book id (plus the title length,
 * so a long title gets a taller book instead of overflowing). Same input, same
 * size — on the server, on hydration and on every revisit.
 */
export function spineSize(id: string, titleLength: number): SpineSize {
  const hash = hashSeed(id)
  const heightJitter = (hash % 1000) / 999 // 0..1
  const widthJitter = ((hash >>> 10) % 1000) / 999 // 0..1, independent bits
  // Long titles need room: ~0.5rem per character beyond 14, capped by the row.
  const titleNeed = Math.max(0, titleLength - 14) * 0.5
  const height = Math.min(
    SPINE_MAX_HEIGHT,
    SPINE_MIN_HEIGHT + heightJitter * (SPINE_MAX_HEIGHT - SPINE_MIN_HEIGHT - 1) + titleNeed,
  )
  const width = SPINE_MIN_WIDTH + widthJitter * (SPINE_MAX_WIDTH - SPINE_MIN_WIDTH)
  return { height: round(height), width: round(width) }
}

/**
 * Title size on the spine in rem: long titles set a little smaller so they
 * stay on the spine (they may still wrap to a second vertical line).
 */
export function spineTitleSize(titleLength: number): number {
  return round(Math.min(1, Math.max(0.78, 1.08 - titleLength * 0.014)))
}

/** Honorifics that never become an initial ("Dr. Mohamed Taha" → "MT"). */
const HONORIFICS = new Set(['dr', 'dr.', 'د', 'د.'])

/**
 * The small mark stamped at the foot of a spine: up to three initials.
 * Latin → "AKT"; Arabic → "أ.خ.ت" (dotted, the usual Arabic abbreviation, so
 * the letters never join into an accidental word).
 */
export function authorInitials(author: string): string {
  const words = author
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 0 && !HONORIFICS.has(word.toLowerCase()))
  const letters = words.slice(0, 3).map((word) => Array.from(word)[0] ?? '')
  const arabic = letters.some((letter) => /[؀-ۿ]/.test(letter))
  return arabic ? letters.join('.') : letters.join('').toUpperCase()
}
