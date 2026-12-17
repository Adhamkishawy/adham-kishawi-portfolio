import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  DEFAULT_SPINE_COLOR,
  SPINE_COLORS,
  SPINE_MAX_HEIGHT,
  SPINE_MAX_WIDTH,
  SPINE_MIN_HEIGHT,
  SPINE_MIN_WIDTH,
  SPINE_PALETTE,
  authorInitials,
  hashSeed,
  isSpineColor,
  spineSize,
  spineTitleSize,
} from '@/lib/bookshelf'
import { mapBooks } from '@/lib/content/content-mappers'
import type { Book } from '@/payload-types'

/**
 * The About-page bookshelf: the pure palette / spine-size helpers, the
 * `mapBooks` view model, and the starter books in content/seed/starter-content.json.
 */

/** WCAG 2.x relative luminance + contrast ratio. */
function luminance(hex: string): number {
  const [r, g, b] = hex
    .slice(1)
    .match(/\w\w/g)!
    .map((channel) => parseInt(channel, 16) / 255)
    .map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}

function contrast(a: string, b: string): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (l1! + 0.05) / (l2! + 0.05)
}

describe('SPINE_PALETTE', () => {
  it('every cloth tone clears WCAG AA (4.5:1) with its spine text colour', () => {
    const failing = SPINE_COLORS.filter(
      (key) => contrast(SPINE_PALETTE[key].cloth, SPINE_PALETTE[key].ink) < 4.5,
    )
    expect(failing).toEqual([])
  })

  it('labels every tone in both admin languages', () => {
    for (const key of SPINE_COLORS) {
      expect(SPINE_PALETTE[key].label.en.trim()).not.toBe('')
      expect(SPINE_PALETTE[key].label.ar.trim()).not.toBe('')
    }
  })

  it('recognises only palette keys', () => {
    expect(isSpineColor('oxblood')).toBe(true)
    expect(isSpineColor(DEFAULT_SPINE_COLOR)).toBe(true)
    expect(isSpineColor('hotpink')).toBe(false)
    expect(isSpineColor('toString')).toBe(false)
    expect(isSpineColor(null)).toBe(false)
  })
})

describe('spineSize (deterministic spine sizing)', () => {
  it('returns the same size for the same id on every call', () => {
    expect(spineSize('42', 8)).toEqual(spineSize('42', 8))
    expect(hashSeed('42')).toBe(hashSeed('42'))
  })

  it('varies between books', () => {
    const sizes = new Set(
      Array.from({ length: 20 }, (_, index) => JSON.stringify(spineSize(String(index + 1), 8))),
    )
    expect(sizes.size).toBeGreaterThan(15)
  })

  it('stays within believable bounds for every id and title length', () => {
    for (let id = 1; id <= 300; id += 1) {
      for (const length of [1, 10, 30, 80]) {
        const { height, width } = spineSize(String(id), length)
        expect(height).toBeGreaterThanOrEqual(SPINE_MIN_HEIGHT)
        expect(height).toBeLessThanOrEqual(SPINE_MAX_HEIGHT)
        expect(width).toBeGreaterThanOrEqual(SPINE_MIN_WIDTH)
        expect(width).toBeLessThanOrEqual(SPINE_MAX_WIDTH)
      }
    }
  })

  it('never gives a long title a shorter book than a short one', () => {
    for (let id = 1; id <= 50; id += 1) {
      expect(spineSize(String(id), 30).height).toBeGreaterThanOrEqual(
        spineSize(String(id), 5).height,
      )
      expect(spineSize(String(id), 30).width).toBe(spineSize(String(id), 5).width)
    }
  })

  it('sets long titles smaller, within a readable range', () => {
    expect(spineTitleSize(5)).toBeGreaterThan(spineTitleSize(25))
    expect(spineTitleSize(1)).toBeLessThanOrEqual(1)
    expect(spineTitleSize(200)).toBeGreaterThanOrEqual(0.78)
  })
})

describe('authorInitials', () => {
  it('uses up to three Latin initials, skipping the Dr. honorific', () => {
    expect(authorInitials('Ahmed Khaled Tawfik')).toBe('AKT')
    expect(authorInitials('Dr. Mohamed Taha')).toBe('MT')
    expect(authorInitials('Naguib Mahfouz')).toBe('NM')
  })

  it('dots Arabic initials so they never join into a word', () => {
    expect(authorInitials('أحمد خالد توفيق')).toBe('أ.خ.ت')
    expect(authorInitials('د. محمد طه')).toBe('م.ط')
  })
})

const UPDATED_AT = '2026-12-17T00:00:00Z'

function makeBook(id: number, overrides: Partial<Book> = {}): Book {
  return {
    id,
    title: { en: `Title ${id}`, ar: `العنوان ${id}` },
    author: { en: `Author ${id}`, ar: `المؤلف ${id}` },
    spineColor: 'navy',
    favorite: false,
    shelfOrder: id,
    status: 'published',
    updatedAt: UPDATED_AT,
    createdAt: UPDATED_AT,
    ...overrides,
  }
}

describe('mapBooks (PublicBook contract)', () => {
  it('keeps published books only, in ascending shelfOrder', () => {
    const books = mapBooks(
      [
        makeBook(1, { shelfOrder: 3 }),
        makeBook(2, { shelfOrder: 1 }),
        makeBook(3, { status: 'draft', shelfOrder: 0 }),
      ],
      'en',
    )
    expect(books.map((book) => book.id)).toEqual(['2', '1'])
  })

  it('maps the active locale and the exact public shape', () => {
    const [book] = mapBooks(
      [makeBook(7, { year: 2008, favorite: true, spineColor: 'oxblood' })],
      'ar',
    )
    expect(book).toEqual({
      id: '7',
      title: 'العنوان 7',
      author: 'المؤلف 7',
      year: 2008,
      spineColor: 'oxblood',
      favorite: true,
    })
  })

  it('omits a missing year and falls back to the default cloth', () => {
    const [book] = mapBooks(
      [makeBook(1, { year: null, spineColor: 'hotpink' as Book['spineColor'] })],
      'en',
    )
    expect(book).not.toHaveProperty('year')
    expect(book!.spineColor).toBe(DEFAULT_SPINE_COLOR)
    expect(book!.favorite).toBe(false)
  })

  it('skips a book without a title or author in the active locale', () => {
    const books = mapBooks(
      [
        makeBook(1, { title: { en: 'Only English', ar: '' } }),
        makeBook(2, { author: { en: '  ', ar: 'مؤلف' } }),
        makeBook(3),
      ],
      'ar',
    )
    expect(books.map((book) => book.id)).toEqual(['2', '3'])
  })

  it('returns [] for an empty shelf', () => {
    expect(mapBooks([], 'en')).toEqual([])
  })
})

type SeedBook = {
  title: { en: string; ar: string }
  author: { en: string; ar: string }
  year?: number
  spineColor: string
  favorite: boolean
  shelfOrder: number
}

describe('starter books (content/seed/starter-content.json)', () => {
  const starter = JSON.parse(
    readFileSync(join(process.cwd(), 'content/seed/starter-content.json'), 'utf8'),
  ) as { books?: SeedBook[] }
  const books = starter.books ?? []

  it('ships a full shelf', () => {
    expect(books.length).toBeGreaterThanOrEqual(12)
  })

  it('fills title and author in both languages, within the field limits', () => {
    for (const book of books) {
      for (const field of [book.title, book.author]) {
        expect(field.en.trim()).not.toBe('')
        expect(field.ar.trim()).not.toBe('')
        expect(field.en.length).toBeLessThanOrEqual(80)
        expect(field.ar.length).toBeLessThanOrEqual(80)
      }
    }
  })

  it('writes the Arabic titles in Arabic script', () => {
    for (const book of books) expect(book.title.ar).toMatch(/[؀-ۿ]/)
  })

  it('uses palette colours, sane years and unique shelf orders', () => {
    for (const book of books) {
      expect(isSpineColor(book.spineColor)).toBe(true)
      if (book.year !== undefined) {
        expect(Number.isInteger(book.year)).toBe(true)
        expect(book.year).toBeGreaterThan(1900)
        expect(book.year).toBeLessThanOrEqual(2026)
      }
    }
    const orders = books.map((book) => book.shelfOrder)
    expect(new Set(orders).size).toBe(orders.length)
  })

  it('carries no notes or opinions (titles and authors only)', () => {
    for (const book of books) {
      expect(Object.keys(book).sort()).toEqual(
        expect.arrayContaining(['author', 'favorite', 'shelfOrder', 'spineColor', 'title']),
      )
      expect(book).not.toHaveProperty('note')
    }
  })

  it('marks the Ahmed Khaled Tawfik and Dr. Mohamed Taha books as favourites', () => {
    const favouriteAuthors = new Set(['Ahmed Khaled Tawfik', 'Dr. Mohamed Taha'])
    for (const book of books) {
      expect(book.favorite).toBe(favouriteAuthors.has(book.author.en))
    }
  })
})
