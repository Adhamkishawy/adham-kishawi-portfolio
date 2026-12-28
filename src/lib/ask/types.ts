import type {
  PublicFaqEntry,
  PublicServiceOffer,
  PublicTimelineEntry,
} from '@/lib/content/content-mappers'
import type { PublicProjectCard, PublicSkillBadge } from '@/lib/content/projects-mapper'

/** Everything the companion may speak from: only what the site already shows. */
export interface SiteFacts {
  owner: { name: string; role: string; intro: string }
  availability: { status: 'available' | 'limited' | 'unavailable'; note?: string }
  /** "I usually reply within 24 hours." */
  promise: string
  story: string
  languages: Array<{ language: string; level: string }>
  services: PublicServiceOffer[]
  projects: PublicProjectCard[]
  skills: PublicSkillBadge[]
  experience: PublicTimelineEntry[]
  education: PublicTimelineEntry[]
  steps: Array<{ title: string; description: string }>
  faq: PublicFaqEntry[]
}

export const SECTION_PLACES = [
  'projects',
  'skills',
  'services',
  'experience',
  'contact',
  'about',
  'resume',
  'faq',
] as const
export type SectionPlace = (typeof SECTION_PLACES)[number]

/** Somewhere he can take the visitor: a section, one project, one skill's book. */
export type PlaceId = SectionPlace | `project:${string}` | `skill:${string}`

export interface Place {
  id: PlaceId
  /** What the button says. */
  label: string
  href: string
}

/** What he does while he says it (an act of companion-acts.ts). */
export type AskGesture = 'talk' | 'present' | 'thanks' | 'think'

export interface ReadyAnswer {
  text: string
  place?: Place
  /** Offer WhatsApp and the contact form under the answer. */
  handOver?: boolean
  /** Start one of his other jobs instead of only answering. */
  start?: 'walk' | 'message'
  gesture?: AskGesture
}

export type AskSource =
  /** Adham's own words or the site's facts. */
  | 'ready'
  /** Written by the model from the site's facts. */
  | 'auto'
  /** No answer: over to Adham. */
  | 'none'
  /** Too many questions in the last hour. */
  | 'limit'

export interface AskAnswer extends ReadyAnswer {
  source: AskSource
  /** Filled when `handOver`: the question is already written in both. */
  contact?: { href: string; whatsapp?: string }
}

/** The translator of the `companion.ask` messages. */
export type Say = (key: string, values?: Record<string, string>) => string
