/**
 * The Home bookcase (specs/010-into-the-painting US2): one book per skill and
 * his real books, side by side on painted shelves. Pure: no React, no Payload.
 *
 * Everything on the shelves comes from the dashboard. A skill book needs no
 * art and no code: its cloth is picked here, and what it opens with is the
 * work done with that skill. Skills listed in DEMOS also pop up a small paper
 * thing to try.
 */
import { SPINE_PALETTE, hashSeed, spineSize, type SpineColor } from './bookshelf'
import type { PublicBook } from './content/content-mappers'
import type { PublicProjectCard, PublicSkillGroup } from './content/projects-mapper'

export type DemoId =
  | 'pages'
  | 'state'
  | 'types'
  | 'layout'
  | 'dashboard'
  | 'server'
  | 'query'
  | 'edge'
  | 'history'

/** Skill slug (dashboard) → the paper pop-up its book opens with. */
export const DEMOS: Readonly<Record<string, DemoId>> = {
  nextjs: 'pages',
  react: 'state',
  typescript: 'types',
  tailwind: 'layout',
  payload: 'dashboard',
  nodejs: 'server',
  sqlite: 'query',
  cloudflare: 'edge',
  git: 'history',
}

export function skillDemo(slug: string): DemoId | undefined {
  return Object.hasOwn(DEMOS, slug) ? DEMOS[slug] : undefined
}

export type ShelfProject = { slug: string; title: string; year: string }

export type SkillVolume = {
  kind: 'skill'
  id: string
  title: string
  group: string
  spineColor: SpineColor
  demo?: DemoId
  /** Published projects done with this skill, in page order. */
  projects: ShelfProject[]
}

export type BookVolume = {
  kind: 'book'
  id: string
  title: string
  author: string
  year?: number
  favorite: boolean
  spineColor: SpineColor
  /** Other titles by the same author on this shelf. */
  alsoByAuthor: string[]
}

export type Volume = SkillVolume | BookVolume
export type Shelf = { id: string; label: string; volumes: SkillVolume[] }

/** Neighbouring skill books never share a cloth: they walk this list in order. */
const SKILL_CLOTHS: readonly SpineColor[] = [
  'navy',
  'rust',
  'linen',
  'teal',
  'olive',
  'oxblood',
  'sand',
  'slate',
  'plum',
  'forest',
]

/** Skill groups with their books; groups without a published skill are left out. */
export function skillShelves(
  groups: readonly PublicSkillGroup[],
  projects: readonly PublicProjectCard[],
): Shelf[] {
  let n = 0
  return groups
    .filter((group) => group.skills.length > 0)
    .map((group) => ({
      id: group.slug,
      label: group.name,
      volumes: group.skills.map((skill) => ({
        kind: 'skill' as const,
        id: skill.slug,
        title: skill.name,
        group: group.name,
        spineColor: SKILL_CLOTHS[n++ % SKILL_CLOTHS.length],
        demo: skillDemo(skill.slug),
        projects: projects
          .filter((project) => project.skills.some((used) => used.slug === skill.slug))
          .map(({ slug, title, year }) => ({ slug, title, year })),
      })),
    }))
}

/** Every published project, for the pop-up that asks questions of them. */
export function shelfProjects(projects: readonly PublicProjectCard[]): ShelfProject[] {
  return projects.map(({ slug, title, year }) => ({ slug, title, year }))
}

/** The words down a spine: a turned «و» between two Latin names reads as a Latin letter, so the spine says "&". */
export function spineTitle(title: string): string {
  return title.replace(/([A-Za-z0-9])\s+و\s*(?=[A-Za-z0-9])/g, '$1 & ')
}

export function bookVolumes(books: readonly PublicBook[]): BookVolume[] {
  return books.map((book) => ({
    kind: 'book',
    id: book.id,
    title: book.title,
    author: book.author,
    year: book.year,
    favorite: book.favorite,
    spineColor: book.spineColor,
    alsoByAuthor: books
      .filter((other) => other.id !== book.id && other.author === book.author)
      .map((other) => other.title),
  }))
}

export type VolumeLook = { height: number; width: number; cloth: string; ink: string; spine: string; titleSize: number }

/** Size (rem) and colours of a spine: stable between server, browser and visits. */
export function volumeLook(volume: Volume): VolumeLook {
  const { cloth, ink } = SPINE_PALETTE[volume.spineColor]
  // The painted cover (scripts/prepare-library.py): without it a book is a title on thin air.
  const spine = `/studio/near/spine-${volume.kind === 'skill' ? 'a' : 'b'}-${volume.spineColor}.webp`
  const length = volume.title.length
  if (volume.kind === 'skill') {
    // Skill books are the big ones: wide enough for a title set large.
    const jitter = (hashSeed(volume.id) % 100) / 99
    return { height: 12.2 + jitter * 1.6, width: 4.4, cloth, ink, spine, titleSize: length > 14 ? 1.1 : 1.5 }
  }
  const size = spineSize(volume.id, length)
  return {
    height: Math.min(13.6, size.height * 0.86),
    width: Math.max(2.3, size.width * 0.74),
    cloth,
    ink,
    spine,
    titleSize: length > 22 ? 0.8 : length > 14 ? 0.9 : 1,
  }
}

/** The same look as CSS variables. Every shelf uses this, so none can miss a part of it. */
export function volumeStyle(volume: Volume): Record<`--${string}`, string> {
  const look = volumeLook(volume)
  return {
    '--vol-h': `${look.height.toFixed(2)}rem`,
    '--vol-w': `${look.width.toFixed(2)}rem`,
    '--vol-title': `${look.titleSize}rem`,
    '--cloth': look.cloth,
    '--spine-ink': look.ink,
    '--spine': `url(${look.spine})`,
  }
}
