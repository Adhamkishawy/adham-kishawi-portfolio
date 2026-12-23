import { describe, expect, it } from 'vitest'

import { filterFaqEntries, normalizeFaqText } from '@/lib/faq-search'

type TestEntry = { id: string; question: string; answer: string }

const entries: TestEntry[] = [
  {
    id: 'pricing',
    question: 'What is your pricing?',
    answer: 'Pricing depends on the project scope and timeline.',
  },
  {
    id: 'stack',
    question: 'Which tech stack do you use?',
    answer: 'Next.js, TypeScript, and Cloudflare.',
  },
  {
    id: 'availability',
    question: 'Are you available for freelance work?',
    answer: 'Yes — send me a message.',
  },
]

describe('normalizeFaqText', () => {
  it('lowercases Latin text', () => {
    expect(normalizeFaqText('NeXt.Js')).toBe('next js')
  })

  it('unifies hamza carriers (أ إ آ → ا)', () => {
    expect(normalizeFaqText('أإآ')).toBe('ااا')
  })

  it('maps ta marbuta to ha (ة → ه)', () => {
    expect(normalizeFaqText('مدرسة')).toBe('مدرسه')
  })

  it('maps alif maqsura to ya (ى → ي)', () => {
    expect(normalizeFaqText('على')).toBe('علي')
  })

  it('strips Arabic diacritics', () => {
    expect(normalizeFaqText('مِصْرُ')).toBe('مصر')
  })

  it('strips tatweel', () => {
    expect(normalizeFaqText('مـــبرمج')).toBe('مبرمج')
  })

  it('replaces punctuation with spaces and collapses whitespace', () => {
    expect(normalizeFaqText('  Hello,   world! (again)  ')).toBe('hello world again')
  })
})

describe('filterFaqEntries', () => {
  it('returns every entry in original order for an empty or whitespace query', () => {
    expect(filterFaqEntries(entries, '').map((entry) => entry.id)).toEqual([
      'pricing',
      'stack',
      'availability',
    ])
    expect(filterFaqEntries(entries, '   ').map((entry) => entry.id)).toEqual([
      'pricing',
      'stack',
      'availability',
    ])
  })

  it('returns a copy of the input, not the same array', () => {
    const result = filterFaqEntries(entries, '')
    expect(result).not.toBe(entries)
    expect(result).toEqual(entries)
  })

  it('requires every token to match somewhere (AND matching)', () => {
    // 'pricing' in the question, 'scope' in the answer — both required.
    expect(filterFaqEntries(entries, 'pricing scope').map((entry) => entry.id)).toEqual(['pricing'])
    // No single entry contains both tokens.
    expect(filterFaqEntries(entries, 'next pricing')).toEqual([])
  })

  it('ranks question matches above answer-only matches', () => {
    const ranked: TestEntry[] = [
      { id: 'answer-only', question: 'How fast do you reply?', answer: 'Hosting lives on Cloudflare.' },
      { id: 'question-hit', question: 'Where is the hosting?', answer: 'Free tiers mostly.' },
    ]
    expect(filterFaqEntries(ranked, 'hosting').map((entry) => entry.id)).toEqual([
      'question-hit',
      'answer-only',
    ])
  })

  it('keeps the original order between equally scored matches', () => {
    const tie: TestEntry[] = [
      { id: 'first', question: 'Alpha?', answer: 'mentions design here' },
      { id: 'second', question: 'Beta?', answer: 'design again' },
    ]
    expect(filterFaqEntries(tie, 'design').map((entry) => entry.id)).toEqual(['first', 'second'])
  })

  it('matches Arabic across normalization differences', () => {
    const arabic: TestEntry[] = [
      { id: 'who', question: 'ادهم مين؟', answer: 'ادهم مطور ويب.' },
      { id: 'work', question: 'بتبدأ إمتى؟', answer: 'شغله الأساسي البرمجه علي النت.' },
    ]
    // أدهم (query) finds ادهم (content).
    expect(filterFaqEntries(arabic, 'أدهم').map((entry) => entry.id)).toEqual(['who'])
    // البرمجة (query, ta marbuta) finds البرمجه (content, ha).
    expect(filterFaqEntries(arabic, 'البرمجة').map((entry) => entry.id)).toEqual(['work'])
    // على (query, alif maqsura) finds علي (content, ya).
    expect(filterFaqEntries(arabic, 'على').map((entry) => entry.id)).toEqual(['work'])
    expect(filterFaqEntries(arabic, 'مصر')).toEqual([])
  })

  it('returns an empty array when nothing matches', () => {
    expect(filterFaqEntries(entries, 'quantum')).toEqual([])
  })
})

describe('normalizeFaqText digits (review 2026-12-23)', () => {
  it('maps Arabic-Indic and Persian digits to ASCII', () => {
    expect(normalizeFaqText('خلال ٣ أسابيع')).toBe(normalizeFaqText('خلال 3 أسابيع'))
    expect(normalizeFaqText('۱۲')).toBe('12')
  })
})
