# Contract: Public Content View Models & Guarantees (002)

Defines the pure, locale-resolved read shapes exposed by `src/lib/content/` to public Server Components. Public pages NEVER read Payload collections directly or receive draft/internal fields.

---

## 1. Guarantees Across All Public Readers

1. **Draft Isolation**: Every collection query enforces `where: { status: { equals: 'published' } }`. Drafts never enter any public view model or `sitemap.ts`.
2. **Locale Resolution**: Every public view model resolves `{ en, ar }` fields into plain `string` (already localized for `'en' | 'ar'`). No bilingual object with missing locale text reaches UI components.
3. **Graceful Degradation (`*Safe`)**: Every reader wraps `'use cache'` queries in a `*Safe` helper returning `null` (for singletons) or a safe empty structure on transient D1 errors, logging once per outage without caching the error.
4. **Honesty & Empty Omission (`FR-021`, `Q5`)**:
   - Testimonials are returned **only** when `publishedTestimonials.length >= 2`; if `0` or `1`, `testimonials` is `[]`.
   - Optional fields (`liveUrl`, `repoUrl`, `metrics`, `decisions`, `diagram`, `hardPart`, `hardPartSnippet`, `learnings`, `visuals`, `startingPrice`, `timelineEstimate`, `photo`, `cvPdfEn`, `cvPdfAr`) are `undefined` / `[]` when omitted so components hide them cleanly.
   - Images (`photo`, `diagram`, `visuals` of kind `'image'`) always carry non-empty `alt` text in the active locale.

---

## 2. Public Interfaces

```ts
export type Locale = 'en' | 'ar'
export type ProjectCategory = 'client' | 'product' | 'open-source'
export type FaqTopic = 'hiring' | 'freelance' | 'pricing' | 'technical' | 'general'

export interface PublicSkillBadge {
  slug: string
  name: string
}

export interface PublicSkillGroup {
  slug: string
  name: string
  skills: PublicSkillBadge[]
}

export interface PublicProjectCard {
  slug: string
  category: ProjectCategory
  featured: boolean
  title: string
  summary: string
  outcomeHeadline: string
  year: string
  skills: PublicSkillBadge[]
  primaryMetric?: { value: string; label: string }
}

export interface PublicCaseStudy extends PublicProjectCard {
  isNda: boolean
  clientOrContext: string
  duration: string
  role: string
  teamSize: string
  liveUrl?: string
  repoUrl?: string
  metrics: Array<{ value: string; label: string; source?: string }>
  contextProblem: string
  roleAndAi: string
  decisions: Array<{ decision: string; alternatives: string; rationale: string }>
  diagram?: { src: string; alt: string }
  hardPart?: string
  hardPartSnippet?: string
  hardPartSnippetCaption?: string
  outcome: string
  learnings?: string
  visuals: Array<{
    kind: 'image' | 'video'
    layout: 'standard' | 'mobile' | 'rtl-ltr'
    src: string
    alt?: string // required when kind === 'image', optional for 'video'
    caption?: string
  }>
  prev?: { slug: string; title: string }
  next?: { slug: string; title: string }
}

export interface PublicTimelineEntry {
  id: string
  entryType: 'experience' | 'education'
  organization: string
  title: string
  timeframe: string
  location?: string
  highlights: string[]
}

export interface PublicServiceOffer {
  id: string
  title: string
  idealFor: string
  summary: string
  deliverables: string[]
  startingPrice?: string
  timelineEstimate?: string
  featuredOnHome: boolean
}

export interface PublicProcessStep {
  stepNumber: number
  title: string
  description: string
}

export interface PublicTestimonial {
  id: string
  authorName: string
  authorRole: string
  companyOrContext?: string
  quote: string
  resultHighlight?: string
  relatedProject?: { slug: string; title: string }
}

export interface PublicFaqEntry {
  id: string
  topic: FaqTopic
  question: string
  answer: string
  featuredOnServices: boolean
}

export interface PublicAboutProfile {
  heroHeadline: string
  primaryCtaHiring: string
  primaryCtaClient: string
  story: string
  photo?: { src: string; alt: string }
  values: Array<{ title: string; description: string }>
  spokenLanguages: Array<{ language: string; level: string }>
  resumeSummary: string
  cvPdfEn?: string
  cvPdfAr?: string
}

export interface PublicPrivacyPolicy {
  lastUpdated: string
  intro: string
  sections: Array<{ heading: string; body: string }>
}

export interface PublicHomeData {
  profile: PublicAboutProfile | null
  featuredProjects: PublicProjectCard[] // max 3
  services: PublicServiceOffer[]
  testimonials: PublicTestimonial[] // [] when < 2 published
  skillGroups: PublicSkillGroup[]
}
```
