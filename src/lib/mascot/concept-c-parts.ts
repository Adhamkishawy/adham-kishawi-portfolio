import type { SeasonId } from '@/lib/seasons'

/**
 * Concept-C character palette & modular part override manifest
 * matching `concepts/concept-c-mascot-pop.png`:
 * beige zip jacket with epaulettes, white henley shirt, dark brown trousers,
 * black sneakers, warm skin tone, dark espresso hair, silver navigator sunglasses.
 */
export const CONCEPT_C_PALETTE = {
  outline: '#3A2A20',
  skin: '#E6B48F',
  skinShade: '#D29B73',
  hair: '#3C2A21',
  hairHighlight: '#5A4134',
  jacket: '#DFD1B8',
  jacketShade: '#C4B395',
  henley: '#F7F5EE',
  henleyShade: '#E3DFD3',
  trousers: '#5F4536',
  trousersShade: '#463226',
  shoe: '#2B2E34',
  shoeSole: '#4A4E57',
  sunglassesFrame: '#8D99A4',
  sunglassesLens: '#232830',
  mugBody: '#F4EDE2',
  mugCoffee: '#5A3F2E',
  nightRim: '#F2B65A',
} as const

export const SEASON_ACCENT_PIN: Record<SeasonId, string> = {
  default: '#3A4A9F',
  winter: '#5D8BB8',
  spring: '#5F8F52',
  summer: '#C78A28',
  autumn: '#B85A2E',
}

export interface ConceptCArtSlotManifest {
  kind: 'procedural' | 'raster'
  /** Optional external PNG/WebP sprite-sheet override dropped in post-milestone outside spec-kit. */
  rasterSheetSrc?: string
}

export const DEFAULT_CONCEPT_C_ART_MANIFEST: ConceptCArtSlotManifest = {
  kind: 'procedural',
}
