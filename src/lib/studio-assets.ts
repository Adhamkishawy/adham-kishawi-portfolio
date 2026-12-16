/**
 * Swappable visual slot registry & canonical `data-perch` identifiers
 * (Feature 003, contracts/studio-slots.md).
 *
 * Feature 003 ships bespoke cel-shaded vector definitions by default; a later art
 * drop can point individual slots to raster exports without touching layouts or
 * page components.
 */

export const PERCH_IDS = [
  'hero-stage',
  'featured-monitor',
  'skills-shelf',
  'process-board',
  'testimonials-cards',
  'timeline-calendar',
  'about-photo',
  'faq-notebook',
  'contact-desk',
  'footer-doormat',
] as const

export type PerchId = (typeof PERCH_IDS)[number]

export const STUDIO_PROP_SLOT_IDS = [
  'prop-featured-monitor',
  'prop-skills-shelf',
  'prop-process-board',
  'prop-testimonials-cards',
  'prop-timeline-calendar',
  'prop-about-photo',
  'prop-faq-notebook',
  'prop-contact-desk',
  'prop-footer-doormat',
] as const

export type StudioPropSlotId = (typeof STUDIO_PROP_SLOT_IDS)[number]

export const STUDIO_SLOT_IDS = ['hero-desktop', 'hero-mobile', ...STUDIO_PROP_SLOT_IDS] as const

export type StudioSlotId = (typeof STUDIO_SLOT_IDS)[number]

export interface StudioSlotConfig {
  id: StudioSlotId
  kind: 'vector' | 'raster'
  perchId: PerchId
  defaultAspectRatio: string
  altRole: 'decorative'
  /** Reserved override path for a future raster asset drop (PNG/WebP). */
  rasterSrc?: string
}

export const STUDIO_ASSET_MANIFEST: Record<StudioSlotId, StudioSlotConfig> = {
  'hero-desktop': {
    id: 'hero-desktop',
    kind: 'vector',
    perchId: 'hero-stage',
    defaultAspectRatio: '640 / 460',
    altRole: 'decorative',
  },
  'hero-mobile': {
    id: 'hero-mobile',
    kind: 'vector',
    perchId: 'hero-stage',
    defaultAspectRatio: '360 / 190',
    altRole: 'decorative',
  },
  'prop-featured-monitor': {
    id: 'prop-featured-monitor',
    kind: 'vector',
    perchId: 'featured-monitor',
    defaultAspectRatio: '80 / 44',
    altRole: 'decorative',
  },
  'prop-skills-shelf': {
    id: 'prop-skills-shelf',
    kind: 'vector',
    perchId: 'skills-shelf',
    defaultAspectRatio: '84 / 44',
    altRole: 'decorative',
  },
  'prop-process-board': {
    id: 'prop-process-board',
    kind: 'vector',
    perchId: 'process-board',
    defaultAspectRatio: '80 / 44',
    altRole: 'decorative',
  },
  'prop-testimonials-cards': {
    id: 'prop-testimonials-cards',
    kind: 'vector',
    perchId: 'testimonials-cards',
    defaultAspectRatio: '80 / 44',
    altRole: 'decorative',
  },
  'prop-timeline-calendar': {
    id: 'prop-timeline-calendar',
    kind: 'vector',
    perchId: 'timeline-calendar',
    defaultAspectRatio: '68 / 44',
    altRole: 'decorative',
  },
  'prop-about-photo': {
    id: 'prop-about-photo',
    kind: 'vector',
    perchId: 'about-photo',
    defaultAspectRatio: '68 / 44',
    altRole: 'decorative',
  },
  'prop-faq-notebook': {
    id: 'prop-faq-notebook',
    kind: 'vector',
    perchId: 'faq-notebook',
    defaultAspectRatio: '72 / 44',
    altRole: 'decorative',
  },
  'prop-contact-desk': {
    id: 'prop-contact-desk',
    kind: 'vector',
    perchId: 'contact-desk',
    defaultAspectRatio: '84 / 44',
    altRole: 'decorative',
  },
  'prop-footer-doormat': {
    id: 'prop-footer-doormat',
    kind: 'vector',
    perchId: 'footer-doormat',
    defaultAspectRatio: '120 / 34',
    altRole: 'decorative',
  },
}

export function resolveStudioSlot(slotId: StudioSlotId): StudioSlotConfig {
  return STUDIO_ASSET_MANIFEST[slotId]
}

const PERCH_ID_SET = new Set<string>(PERCH_IDS)

export function isValidPerchId(value: string): value is PerchId {
  return PERCH_ID_SET.has(value)
}
