/**
 * Seasonal studio configuration, density caps, normalizers, and runtime motion
 * gating (Feature 003, data-model.md §3 & §5). Pure TypeScript so it runs safely
 * in Node unit tests, Server Components, and Client Components alike.
 */

export const SEASON_IDS = ['default', 'winter', 'spring', 'summer', 'autumn'] as const
export type SeasonId = (typeof SEASON_IDS)[number]

export const AMBIENT_EFFECTS_LEVELS = ['off', 'subtle', 'normal'] as const
export type AmbientEffectsLevel = (typeof AMBIENT_EFFECTS_LEVELS)[number]

export type WindowTheme = 'clear' | 'winter-dusk' | 'spring-blossom' | 'summer-sun' | 'autumn-amber'
export type PropTheme =
  | 'none'
  | 'winter-scarf-mug'
  | 'spring-bloom'
  | 'summer-fan-drink'
  | 'autumn-throw-leaves'
export type ParticleMotif = 'dust' | 'snow' | 'petals' | 'sun-motes' | 'leaves'

export interface DensityPair {
  mobile: number
  desktop: number
}

export interface SeasonPreset {
  id: SeasonId
  windowTheme: WindowTheme
  propTheme: PropTheme
  particleMotif: ParticleMotif
  densityCaps: {
    subtle: DensityPair
    normal: DensityPair
  }
}

export const SEASON_PRESETS: Record<SeasonId, SeasonPreset> = {
  default: {
    id: 'default',
    windowTheme: 'clear',
    propTheme: 'none',
    particleMotif: 'dust',
    densityCaps: {
      subtle: { mobile: 7, desktop: 12 },
      normal: { mobile: 14, desktop: 24 },
    },
  },
  winter: {
    id: 'winter',
    windowTheme: 'winter-dusk',
    propTheme: 'winter-scarf-mug',
    particleMotif: 'snow',
    densityCaps: {
      subtle: { mobile: 10, desktop: 18 },
      normal: { mobile: 18, desktop: 32 },
    },
  },
  spring: {
    id: 'spring',
    windowTheme: 'spring-blossom',
    propTheme: 'spring-bloom',
    particleMotif: 'petals',
    densityCaps: {
      subtle: { mobile: 8, desktop: 14 },
      normal: { mobile: 15, desktop: 26 },
    },
  },
  summer: {
    id: 'summer',
    windowTheme: 'summer-sun',
    propTheme: 'summer-fan-drink',
    particleMotif: 'sun-motes',
    densityCaps: {
      subtle: { mobile: 8, desktop: 14 },
      normal: { mobile: 14, desktop: 24 },
    },
  },
  autumn: {
    id: 'autumn',
    windowTheme: 'autumn-amber',
    propTheme: 'autumn-throw-leaves',
    particleMotif: 'leaves',
    densityCaps: {
      subtle: { mobile: 8, desktop: 14 },
      normal: { mobile: 15, desktop: 26 },
    },
  },
}

export function normalizeSeasonId(value: unknown): SeasonId {
  switch (value) {
    case 'default':
    case 'winter':
    case 'spring':
    case 'summer':
    case 'autumn':
      return value
    default:
      return 'default'
  }
}

export function normalizeAmbientEffectsLevel(value: unknown): AmbientEffectsLevel {
  switch (value) {
    case 'off':
    case 'subtle':
    case 'normal':
      return value
    default:
      return 'subtle'
  }
}

export function getSeasonPreset(season: unknown): SeasonPreset {
  return SEASON_PRESETS[normalizeSeasonId(season)]
}

export interface AmbientEnvironmentInput {
  ambientEffects: AmbientEffectsLevel
  prefersReducedMotion: boolean
  saveData?: boolean
  hardwareConcurrency?: number
}

export interface AmbientRuntimeInput extends AmbientEnvironmentInput {
  visitorPaused: boolean
  documentHidden: boolean
  offScreen?: boolean
}

/**
 * Returns true when environment or dashboard configuration suppresses particles
 * completely (so both `<AmbientSeasonLoader>` and `<AmbientEffectsToggle>` hide).
 */
export function isAmbientSuppressedByEnvironment(input: AmbientEnvironmentInput): boolean {
  if (input.ambientEffects === 'off') return true
  if (input.prefersReducedMotion) return true
  if (input.saveData === true) return true
  if (typeof input.hardwareConcurrency === 'number' && input.hardwareConcurrency <= 2) return true
  return false
}

/**
 * Pure state-matrix gate matching `specs/003-studio-hero-seasons/data-model.md` §5.
 */
export function shouldRunAmbientParticles(input: AmbientRuntimeInput): boolean {
  if (isAmbientSuppressedByEnvironment(input)) return false
  if (input.visitorPaused) return false
  if (input.documentHidden) return false
  if (input.offScreen) return false
  return true
}
