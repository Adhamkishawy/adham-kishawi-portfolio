import { existsSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import en from '../../messages/en.json'
import ar from '../../messages/ar.json'
import { DEMOS, bookVolumes, shelfProjects, skillDemo, skillShelves, spineTitle, volumeLook } from '@/lib/bookcase'
import { SPINE_COLORS } from '@/lib/bookshelf'
import type { PublicBook } from '@/lib/content/content-mappers'
import type { PublicProjectCard } from '@/lib/content/projects-mapper'

const project = (slug: string, skills: string[]) =>
  ({ slug, title: slug.toUpperCase(), year: '2026', skills: skills.map((s) => ({ slug: s, name: s })) }) as PublicProjectCard
const group = (slug: string, skills: string[]) => ({ slug, name: slug, skills: skills.map((s) => ({ slug: s, name: s })) })
const book = (id: string, author: string): PublicBook => ({ id, title: `Title ${id}`, author, spineColor: 'navy', favorite: false })

describe('skill shelves', () => {
  it('one book per skill, with the published work done with it', () => {
    const [front] = skillShelves([group('front', ['react', 'vue']), group('empty', [])], [project('a', ['react']), project('b', ['go'])])
    expect(front.volumes.map((v) => v.id)).toEqual(['react', 'vue'])
    expect(front.volumes[0].projects).toEqual([{ slug: 'a', title: 'A', year: '2026' }])
    expect(front.volumes[1].projects).toEqual([])
  })

  it('leaves out a group with nothing in it, and never repeats a cloth side by side', () => {
    const shelves = skillShelves([group('empty', []), group('many', Array.from({ length: 24 }, (_, i) => `s${i}`))], [])
    expect(shelves).toHaveLength(1)
    const cloths = shelves[0].volumes.map((v) => v.spineColor)
    cloths.slice(1).forEach((cloth, i) => expect(cloth).not.toBe(cloths[i]))
  })

  it('a skill nobody prepared a pop-up for still gets its book', () => {
    expect(skillDemo('cobol')).toBeUndefined()
    expect(skillDemo('constructor')).toBeUndefined()
    expect(skillDemo('react')).toBe('state')
  })

  it('every pop-up has its texts in both languages', () => {
    for (const id of Object.values(DEMOS)) {
      for (const messages of [en, ar]) {
        const { title, body } = messages.home.bookcase.demos[id]
        expect(title && body, id).toBeTruthy()
      }
    }
    expect(ar.home.bookcase.demos.edge.cities).toHaveLength(en.home.bookcase.demos.edge.cities.length)
    expect(ar.home.bookcase.demos.history.steps).toHaveLength(en.home.bookcase.demos.history.steps.length)
  })
})

describe('words on a spine', () => {
  it('says "&" for a turned «و» between Latin names, and leaves Arabic titles alone', () => {
    expect(spineTitle('Git و GitHub')).toBe('Git & GitHub')
    expect(spineTitle('SQL / SQLite (D1)')).toBe('SQL / SQLite (D1)')
    expect(spineTitle('يوتوبيا و الظل')).toBe('يوتوبيا و الظل')
  })
})

describe('real books', () => {
  it('know their author’s other titles on the shelf', () => {
    const [a, , c] = bookVolumes([book('1', 'X'), book('2', 'X'), book('3', 'Y')])
    expect(a.alsoByAuthor).toEqual(['Title 2'])
    expect(c.alsoByAuthor).toEqual([])
  })
})

it('spines are the same size on every render and fit the row', () => {
  const [volume] = bookVolumes([{ ...book('9', 'X'), title: 'A very long title that would not fit anywhere' }])
  expect(volumeLook(volume)).toEqual(volumeLook(volume))
  expect(volumeLook(volume).height).toBeLessThanOrEqual(14)
  // Every cloth has its painted cover, for both kinds of book.
  for (const spineColor of SPINE_COLORS)
    for (const v of [{ ...volume, spineColor }, { ...skillShelves([group('a', ['x'])], [])[0].volumes[0], spineColor }])
      expect(existsSync(`public${volumeLook(v).spine}`)).toBe(true)
  expect(shelfProjects([project('a', [])])).toEqual([{ slug: 'a', title: 'A', year: '2026' }])
})
