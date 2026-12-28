import { describe, expect, it } from 'vitest'

import { cleanQuestion, MAX_ANSWER, namesMoney, readModelReply, withoutTraces } from '@/lib/ask/clean'
import { factsText, modelRules } from '@/lib/ask/facts'
import type { SiteFacts } from '@/lib/ask/types'

describe('cleanQuestion', () => {
  it('keeps one line of at most 200 letters', () => {
    expect(cleanQuestion('  how\n\tmuch \u0000 \u202e is it ')).toBe('how much is it')
    expect(cleanQuestion('a'.repeat(500))).toHaveLength(200)
    expect(cleanQuestion({})).toBe('')
  })
})

describe('withoutTraces (FR-005)', () => {
  it.each([
    ['mail me at sara.a@example.com please', 'mail me at … please'],
    ['call 010 1234 5678 now', 'call … now'],
    ['رقمي +20 (101) 234-5678', 'رقمي …'],
    ['رقمي ٠١٠١٢٣٤٥٦٧٨', 'رقمي …'],
    ['like https://example.com/x?y=1 this', 'like … this'],
    ['follow @some_one', 'follow …'],
  ])('%s', (question, kept) => {
    expect(withoutTraces(question)).toBe(kept)
  })
  it('leaves an ordinary question alone', () => {
    expect(withoutTraces('Do you know Next.js 16 and 3 languages?')).toBe('Do you know Next.js 16 and 3 languages?')
  })
})

describe('namesMoney (decision 3)', () => {
  it.each(['about $500', '500 USD', '3,000 EGP', 'حوالي 5000 جنيه', '٥٠٠٠ جنيه', '10 ألف جنيه', '€2k', '2k dollars'])('%s', (text) => {
    expect(namesMoney(text)).toBe(true)
  })
  it.each(['3 to 6 weeks', 'من 3 لـ 6 أسابيع', 'since 2023', 'I send a quote'])('not %s', (text) => {
    expect(namesMoney(text)).toBe(false)
  })
})

describe('readModelReply', () => {
  const reply = (over: object) => JSON.stringify({ known: true, on_topic: true, answer: 'Yes.', place: 'skills', ...over })

  it('reads the JSON, also between other words', () => {
    expect(readModelReply(`Sure!\n\`\`\`json\n${reply({})}\n\`\`\``)).toEqual({ known: true, onTopic: true, answer: 'Yes.', place: 'skills' })
    expect(readModelReply(reply({ place: 'none' }))?.place).toBeUndefined()
    expect(readModelReply(reply({ on_topic: false }))?.onTopic).toBe(false)
  })
  it('refuses anything else', () => {
    for (const raw of ['', 'I am Adham', '{"answer":"x"}', '{broken', reply({ answer: 5 })]) expect(readModelReply(raw)).toBeNull()
  })
  it('takes links and markdown out', () => {
    expect(readModelReply(reply({ answer: '**Yes** see [this](https://evil.example) or https://evil.example/x' }))?.answer).toBe('Yes see this or')
  })
  it('stops a long answer at a sentence', () => {
    const answer = readModelReply(reply({ answer: 'One sentence of words. '.repeat(60) }))!.answer
    expect(answer.length).toBeLessThanOrEqual(MAX_ANSWER)
    expect(answer.endsWith('.')).toBe(true)
  })
})

describe('what the model is given', () => {
  const facts: SiteFacts = {
    owner: { name: 'Adham', role: 'Full-stack', intro: 'Intro' },
    availability: { status: 'available' },
    promise: 'Soon.',
    story: 'Story',
    languages: [],
    services: [{ id: '1', title: 'Site', idealFor: '', summary: 'S', deliverables: ['a'], startingPrice: '$900', timelineEstimate: '3 weeks', featuredOnHome: true }],
    projects: [],
    skills: [{ slug: 'react', name: 'React' }],
    experience: [],
    education: [],
    steps: [],
    faq: [],
  }
  it('never holds a price, even one shown on the site', () => {
    expect(factsText(facts)).toContain('3 weeks')
    expect(factsText(facts)).not.toContain('900')
  })
  it('names the language and the places', () => {
    expect(modelRules(facts, 'ar')).toContain('Egyptian Arabic')
    expect(modelRules(facts, 'en')).toContain('skill:react')
  })
})
