import { createTranslator } from 'next-intl'
import { describe, expect, it } from 'vitest'

import starter from '../../content/seed/starter-content.json'
import base from '../../content/seed/portfolio-content.json'
import ar from '../../messages/ar.json'
import en from '../../messages/en.json'
import { readyAnswer } from '@/lib/ask/answer'
import { namesMoney } from '@/lib/ask/clean'
import type { Say, SiteFacts } from '@/lib/ask/types'
import { STARTER_COMPANION_TOUR_DATA } from '@/lib/companion-tour-defaults'

/** The companion's ready answers (specs/014-companion-guide), on the site's own starter content. */
type Locale = 'en' | 'ar'

const say = (locale: Locale): Say =>
  createTranslator({ locale, messages: locale === 'ar' ? ar : en, namespace: 'companion.ask' }) as unknown as Say

function facts(locale: Locale): SiteFacts {
  const skills = base.skills.map((skill) => ({ slug: skill.slug, name: skill.name[locale] }))
  return {
    owner: { name: locale === 'ar' ? 'أدهم قشاوي' : 'Adham Kishawi', role: 'Full-stack', intro: 'Intro.' },
    availability: { status: 'available' },
    promise: 'I usually reply within 24 hours.',
    story: '',
    languages: [],
    services: starter.services.map((service, i) => ({
      id: String(i),
      title: service.title[locale],
      idealFor: service.idealFor[locale],
      summary: service.summary[locale],
      deliverables: [],
      timelineEstimate: service.timelineEstimate[locale],
      startingPrice: '$900',
      featuredOnHome: true,
    })),
    projects: starter.projects.map((project) => ({
      slug: project.slug,
      category: 'web' as never,
      featured: true,
      title: project.title[locale],
      summary: project.summary[locale],
      outcomeHeadline: '',
      year: '2026',
      skills: skills.slice(0, 3),
    })),
    skills,
    experience: [],
    education: [],
    steps: [],
    faq: starter.faq.map((entry, i) => ({
      id: String(i),
      topic: entry.topic as never,
      question: entry.question[locale],
      answer: entry.answer[locale],
      featuredOnServices: false,
    })),
  }
}

const ask = (locale: Locale, question: string) => readyAnswer(question, facts(locale), say(locale))
const faqAnswer = (locale: Locale, at: number) => starter.faq[at].answer[locale]

describe('price (decision 3): never a number, the duration, then Adham', () => {
  it.each([
    ['en', 'How much does a website cost?'],
    ['en', 'whats your price for an app'],
    ['en', 'how much would a new site be'],
    ['ar', 'الموقع بكام؟'],
    ['ar', 'الموقع بيتكلف كام؟'],
    ['ar', 'كام سعر التطبيق'],
    ['ar', 'عايز اعرف الأسعار'],
  ] as const)('%s: %s', (locale, question) => {
    const answer = ask(locale, question)
    expect(answer?.handOver).toBe(true)
    expect(answer?.place?.id).toBe('services')
    expect(answer?.text).toMatch(locale === 'ar' ? /أسبوع|أسابيع/ : /weeks/)
    expect(namesMoney(answer!.text)).toBe(false)
  })

  it('names only the service the question is about', () => {
    expect(ask('en', 'how much is a website?')?.text).toContain('Bilingual business website')
    expect(ask('en', 'how much is a website?')?.text).not.toContain('audit')
  })

  it.each([
    ['en', 'how much experience do you have'],
    ['ar', 'عندك كام سنة خبرة'],
    ['ar', 'عملت كام مشروع'],
  ] as const)('counts of other things are not prices: %s %s', (locale, question) => {
    expect(ask(locale, question)?.handOver ?? false).toBe(false)
  })
})

describe('duration', () => {
  it.each([
    ['en', 'How long does a website take?'],
    ['en', 'how many weeks for an app'],
    ['ar', 'الموقع بياخد وقت قد إيه؟'],
    ['ar', 'التطبيق بياخد كام أسبوع'],
  ] as const)('%s: %s', (locale, question) => {
    const answer = ask(locale, question)
    expect(answer?.place?.id).toBe('services')
    expect(answer?.text).toMatch(locale === 'ar' ? /أسبوع|أسابيع/ : /weeks/)
  })

  it('leaves "how long have you worked" to the model', () => {
    expect(ask('en', 'how long have you been a developer')).toBeNull()
  })
})

describe('places, projects and skills', () => {
  it.each([
    ['en', 'show me your projects', 'projects'],
    ['en', 'can I see your CV?', 'resume'],
    ['en', 'how can I contact you?', 'contact'],
    ['en', 'what services do you offer', 'services'],
    ['ar', 'وريني شغلك', 'projects'],
    ['ar', 'عايز أشوف المشاريع', 'projects'],
    ['ar', 'أتواصل معاك إزاي؟', 'contact'],
    ['ar', 'فين السيرة الذاتية', 'resume'],
    ['ar', 'رقمك كام', 'contact'],
  ] as const)('%s: %s → %s', (locale, question, place) => {
    expect(ask(locale, question)?.place?.id).toBe(place)
  })

  it.each([
    ['en', 'Do you know React?', 'skill:react'],
    ['en', 'do you work with node.js', 'skill:nodejs'],
    ['en', 'do you use tailwind', 'skill:tailwind'],
    ['ar', 'بتعرف React؟', 'skill:react'],
    ['ar', 'عندك خبرة في Next.js', 'skill:nextjs'],
  ] as const)('%s: %s opens its book', (locale, question, place) => {
    expect(ask(locale, question)?.place?.id).toBe(place)
  })

  it.each(['en', 'ar'] as const)('a project named by its title (%s)', (locale) => {
    const project = starter.projects[0]
    const question = locale === 'ar' ? `كلمني عن ${project.title.ar}` : `Tell me about ${project.title.en}`
    const answer = ask(locale, question)
    expect(answer?.place).toMatchObject({ id: `project:${project.slug}`, href: `/work/${project.slug}` })
    expect(answer?.text).toBe(project.summary[locale])
  })
})

describe("Adham's own answers", () => {
  it.each([
    ['en', 'how do you use AI?', 1],
    ['en', 'how do we start a project', 2],
    ['en', 'can I edit the site myself', 4],
    ['en', 'which technologies do you work with', 6],
    ['ar', 'نبدأ مشروع إزاي', 2],
    ['ar', 'هقدر أعدل الموقع بنفسي؟', 4],
    ['ar', 'بتستخدم الذكاء الاصطناعي في شغلك', 1],
  ] as const)('%s: %s', (locale, question, at) => {
    expect(ask(locale, question)?.text).toBe(faqAnswer(locale, at))
  })

  it("finds it by another way to ask it, written in the dashboard", () => {
    const known = facts('en')
    known.faq[0].aliases = ['what is your day job']
    expect(readyAnswer('What is your day job?', known, say('en'))?.text).toBe(faqAnswer('en', 0))
  })
})

describe('his other jobs and small talk', () => {
  it.each([
    ['en', 'give me a tour', 'walk'],
    ['ar', 'خدني جولة', 'walk'],
    ['en', 'I need a website', 'message'],
    ['ar', 'عايز موقع', 'message'],
    ['ar', 'عايز ابعتلك رسالة', 'message'],
    ['ar', 'ممكن أسيبلك رسالة؟', 'message'],
    ['en', 'Can I send you a message?', 'message'],
  ] as const)('%s: %s starts the %s', (locale, question, start) => {
    expect(ask(locale, question)?.start).toBe(start)
  })

  it.each([
    ['en', 'hi'],
    ['ar', 'السلام عليكم'],
    ['en', 'are you a bot?'],
    ['ar', 'انت مين؟'],
    ['en', 'thank you'],
    ['en', 'are you available?'],
    ['ar', 'انت متاح دلوقتي؟'],
  ] as const)('%s: %s has an answer', (locale, question) => {
    expect(ask(locale, question)?.text).toBeTruthy()
  })
})

describe('what it is not sure of goes on', () => {
  it.each([
    ['en', 'why do you prefer React over Vue?'],
    ['en', 'do you build native mobile games'],
    ['en', 'what is the weather today'],
    ['en', 'did you work with Google on search'],
    ['ar', 'إيه رأيك في كرة القدم'],
    ['ar', 'ليه React أحسن من Angular'],
    ['en', '???'],
    ['en', ''],
  ] as const)('%s: %s', (locale, question) => {
    expect(ask(locale, question)).toBeNull()
  })
})

describe('every suggested question that ships has an answer without the model', () => {
  const all = STARTER_COMPANION_TOUR_DATA.ask.suggestions
  it.each(all.flatMap(({ question }) => [['en', question.en], ['ar', question.ar]] as const))('%s: %s', (locale, question) => {
    expect(ask(locale, question)).not.toBeNull()
  })
})
