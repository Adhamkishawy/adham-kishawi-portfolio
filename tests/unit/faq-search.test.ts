import { describe, expect, it } from 'vitest'

import {
  filterFaqEntries,
  MAX_FAQ_QUERY,
  normalizeFaqText,
  rankFaqGroups,
  readFaqQuery,
} from '@/lib/faq-search'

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

describe('filterFaqEntries for whole questions ("Ask me", feature 009)', () => {
  const entries = [
    { id: 'price', question: 'How much does a website cost?', answer: 'It depends on scope; a small site starts at a fixed price.' },
    { id: 'time', question: 'How long does a project take?', answer: 'Most sites take three to six weeks.' },
    { id: 'arabic', question: 'Do you build Arabic sites properly?', answer: 'Yes, right-to-left layouts are built in from the start.' },
  ]

  it('ignores filler words in a natural question', () => {
    expect(filterFaqEntries(entries, 'what is the cost of a website?').map((e) => e.id)).toEqual(['price'])
  })

  it('matches English synonyms', () => {
    expect(filterFaqEntries(entries, 'pricing').map((e) => e.id)).toEqual(['price'])
    expect(filterFaqEntries(entries, 'timeline').map((e) => e.id)).toContain('time')
  })

  it('matches Egyptian Arabic and Franco spellings of the same idea', () => {
    expect(filterFaqEntries(entries, 'الموقع بكام؟').map((e) => e.id)).toContain('price')
    expect(filterFaqEntries(entries, 'se3r el mawke3').map((e) => e.id)).toContain('price')
    expect(filterFaqEntries(entries, 'بتعمل مواقع عربي؟').map((e) => e.id)).toContain('arabic')
  })

  it('falls back to most-token matches for longer questions', () => {
    // "budget" and "website" match the price entry; "tomorrow" matches nothing.
    expect(filterFaqEntries(entries, 'website budget tomorrow').map((e) => e.id)).toEqual(['price'])
  })

  it('returns nothing for an unrelated question', () => {
    expect(filterFaqEntries(entries, 'favourite football team')).toEqual([])
  })
})

describe('readFaqQuery (009 ?q= prefill)', () => {
  it('reads a string, trims it and caps it at MAX_FAQ_QUERY', () => {
    expect(readFaqQuery('  how much?  ')).toBe('how much?')
    expect(readFaqQuery('x'.repeat(MAX_FAQ_QUERY + 50))).toHaveLength(MAX_FAQ_QUERY)
  })

  it('takes the first value when repeated and ignores missing values', () => {
    expect(readFaqQuery(['price', 'time'])).toBe('price')
    expect(readFaqQuery(undefined)).toBe('')
    expect(readFaqQuery([])).toBe('')
  })
})

describe('Ask me against the real seed wording', () => {
  const en = [
    { id: 'price', question: 'How do you price a project?', answer: 'Per project, never per hour.' },
    { id: 'stack', question: 'Which stack do you ship?', answer: 'Next.js on Cloudflare, Payload for content.' },
  ]
  const ar = [
    { id: 'price', question: 'بتسعّر المشروع إزاي؟', answer: 'بالمشروع، مش بالساعة.' },
    { id: 'stack', question: 'بتشتغل بأي تقنيات؟', answer: 'Next.js على Cloudflare، وPayload للمحتوى.' },
  ]

  it('treats "how much" and "website" as asking about a project price', () => {
    expect(filterFaqEntries(en, 'how much does a website cost?').map((e) => e.id)).toEqual(['price'])
    expect(filterFaqEntries(ar, 'الموقع بكام؟').map((e) => e.id)).toEqual(['price'])
  })
})

describe('rankFaqGroups', () => {
  const groups = [
    {
      topicKey: 'freelance',
      entries: [
        {
          id: 'start',
          question: 'How do we start a project together?',
          answer: 'A short call about the website, then a written scope and price.',
        },
      ],
    },
    { topicKey: 'tech', entries: [{ id: 'stack', question: 'Which stack?', answer: 'Next.js.' }] },
    {
      topicKey: 'pricing',
      entries: [
        {
          id: 'price',
          question: 'How much does a website cost?',
          answer: 'It depends on the scope.',
        },
      ],
    },
  ]

  it('puts the topic with the best answer first and drops empty topics', () => {
    const ranked = rankFaqGroups(groups, 'how much does a website cost')
    expect(ranked.map((g) => g.topicKey)).toEqual(['pricing', 'freelance'])
    expect(ranked[0]?.entries.map((e) => e.id)).toEqual(['price'])
  })

  it('keeps the original topic order when scores tie', () => {
    const twin = (topicKey: string, id: string) => ({
      topicKey,
      entries: [{ id, question: 'Do you write tests?', answer: 'Yes, unit and e2e.' }],
    })
    const ranked = rankFaqGroups([twin('b', 'b1'), twin('a', 'a1')], 'tests')
    expect(ranked.map((g) => g.topicKey)).toEqual(['b', 'a'])
    expect(rankFaqGroups(groups, 'zzzqqq')).toEqual([])
  })
})

describe('word boundaries (feature 009 audit, 2026-12-25)', () => {
  const list = [
    { id: 'availability', question: 'What is your availability?', answer: 'I maintain a waiting list.' },
    { id: 'ai', question: 'How do you use AI in your work?', answer: 'I review every line.' },
    { id: 'types', question: 'Do you write TypeScript?', answer: 'Yes.' },
  ]
  const ids = (query: string) => filterFaqEntries(list, query).map((e) => e.id)

  it('does not find a short word or synonym inside another word', () => {
    expect(ids('ai')).toEqual(['ai'])
    expect(ids('ذكاء')).toEqual(['ai'])
    // "bkam" stands for "rate" and "fee"; neither is inside "maintain".
    expect(ids('bkam')).toEqual([])
  })

  it('still finds a word from its first letters or a long part of it', () => {
    expect(ids('avail')).toEqual(['availability'])
    expect(ids('script')).toEqual(['types'])
  })

  it('finds an Arabic synonym behind an article or a joined particle', () => {
    const arabic = [{ id: 'cost', question: 'إيه التكلفة؟', answer: 'على حسب الشغل.' }]
    expect(filterFaqEntries(arabic, 'price').map((e) => e.id)).toEqual(['cost'])
  })
})
