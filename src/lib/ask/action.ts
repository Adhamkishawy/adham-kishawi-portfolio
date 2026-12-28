'use server'

import { getTranslations } from 'next-intl/server'
import { headers } from 'next/headers'

import { getRequestIp } from '@/auth/events'
import { checkContactRateLimit } from '@/lib/contact/rate-limit'
import { getPublicAboutProfileSafe } from '@/lib/content/about'
import { isModelAllowed } from '@/lib/content/companion-tour'
import { getPublishedFaqGroupsSafe } from '@/lib/content/faq'
import { getPublishedProjectsSafe } from '@/lib/content/projects'
import { getPublishedProcessStepsSafe, getPublishedServicesSafe } from '@/lib/content/services'
import { getPublishedSkillsSafe } from '@/lib/content/skills'
import { getPublishedTimelineSafe } from '@/lib/content/timeline'
import { normalizeFaqText } from '@/lib/faq-search'
import { getSharedPayload } from '@/lib/payload-singleton'
import { getPublicSettingsSafe, RESPONSE_PROMISE_FALLBACK } from '@/lib/settings'
import { buildWhatsAppUrl } from '@/lib/whatsapp'

import { placeOf, readyAnswer } from './answer'
import { cleanQuestion, namesMoney, readModelReply, withoutTraces } from './clean'
import { modelRules } from './facts'
import { forgetOldQuestions } from './forget'
import { askModel } from './model'
import type { AskAnswer, ReadyAnswer, Say, SiteFacts } from './types'

/** FR-004: how many questions of one visitor reach the model or the store in an hour. */
const ASK_MAX = Number(process.env.ASK_RATE_LIMIT_MAX) > 0 ? Number(process.env.ASK_RATE_LIMIT_MAX) : 20

async function readFacts(locale: 'en' | 'ar'): Promise<{ facts: SiteFacts; phone: string }> {
  const [settings, about, services, steps, projects, skills, timeline, faq] = await Promise.all([
    getPublicSettingsSafe(locale),
    getPublicAboutProfileSafe(locale),
    getPublishedServicesSafe(locale),
    getPublishedProcessStepsSafe(locale),
    getPublishedProjectsSafe(locale),
    getPublishedSkillsSafe(locale),
    getPublishedTimelineSafe(locale),
    getPublishedFaqGroupsSafe(locale),
  ])
  return {
    phone: settings?.contact.phone ?? '',
    facts: {
      owner: settings?.owner ?? { name: locale === 'ar' ? 'أدهم' : 'Adham', role: '', intro: '' },
      availability: settings?.availability ?? { status: 'available' },
      promise: settings?.contact.responseTimePromise ?? RESPONSE_PROMISE_FALLBACK[locale],
      story: about?.story ?? '',
      languages: about?.spokenLanguages ?? [],
      services,
      steps,
      projects,
      skills,
      experience: timeline.experience,
      education: timeline.education,
      faq: faq.flatMap(({ entries }) => entries),
    },
  }
}

/**
 * Keeps a question nobody could answer: the words without addresses and
 * numbers, the language and the page. Asked again, it is counted, not kept
 * twice. Never breaks the answer.
 */
async function keep(question: string, locale: 'en' | 'ar', page: string): Promise<void> {
  const words = withoutTraces(question)
  if (normalizeFaqText(words).length < 3) return
  try {
    const payload = await getSharedPayload()
    const { docs } = await payload.find({
      collection: 'companion-questions',
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: { and: [{ question: { equals: words } }, { locale: { equals: locale } }] },
    })
    const known = docs[0]
    if (known) {
      await payload.update({
        collection: 'companion-questions',
        id: known.id,
        overrideAccess: true,
        data: { times: known.times + 1 },
      })
    } else {
      await payload.create({
        collection: 'companion-questions',
        overrideAccess: true,
        data: { question: words, locale, page, times: 1 },
      })
    }
  } catch (error) {
    console.error('companion: a question was not kept:', error instanceof Error ? error.message : error)
  }
}

/**
 * A visitor's question to the companion (specs/014-companion-guide). Posts to
 * the page it is asked on, like the contact form, so the closed `/api` of the
 * Worker stays closed. The order is FR-001: ready answers, the model, Adham.
 */
export async function askAdham(input: {
  question: string
  locale: string
  page: string
}): Promise<AskAnswer> {
  const locale = input?.locale === 'ar' ? 'ar' : 'en'
  const question = cleanQuestion(input?.question)
  const page = cleanQuestion(input?.page).replace(/[^a-z0-9/-]/gi, '').slice(0, 80)
  const say = (await getTranslations({ locale, namespace: 'companion.ask' })) as unknown as Say
  const { facts, phone } = await readFacts(locale)

  const finish = (answer: ReadyAnswer, source: AskAnswer['source']): AskAnswer => {
    if (!answer.handOver) return { ...answer, source }
    const query = new URLSearchParams({ intent: 'other', message: question })
    const whatsapp = buildWhatsAppUrl(phone, say('whatsappText', { question }))
    return { ...answer, source, contact: { href: `/contact?${query}`, ...(whatsapp ? { whatsapp } : {}) } }
  }
  const noAnswer = () => finish({ text: say('none', { promise: facts.promise }), handOver: true, gesture: 'think' }, 'none')

  if (question === '') return finish({ text: say('hello'), gesture: 'talk' }, 'ready')
  const ready = readyAnswer(question, facts, say)
  if (ready) return finish(ready, 'ready')

  try {
    const h = await headers()
    const payload = await getSharedPayload()
    const limit = await checkContactRateLimit(payload, {
      ip: getRequestIp(h) ?? '',
      userAgent: h.get('user-agent') ?? '',
      scope: { name: 'ask', max: ASK_MAX },
    })
    if (!limit.allowed) return finish({ text: say('limit'), handOver: true, gesture: 'talk' }, 'limit')
    await forgetOldQuestions(payload)
  } catch (error) {
    // Without its counter the model stays closed: over to Adham.
    console.error('companion: the counter did not answer:', error instanceof Error ? error.message : error)
    return noAnswer()
  }

  const raw = (await isModelAllowed()) ? await askModel(modelRules(facts, locale), withoutTraces(question)) : null
  const reply = raw === null ? null : readModelReply(raw)
  if (reply && !reply.onTopic) return finish({ text: say('offTopic'), gesture: 'think' }, 'ready')

  const said = reply && !namesMoney(reply.answer) ? reply.answer : ''
  if (reply?.known && said) {
    return finish({ text: said, place: reply.place ? placeOf(reply.place, facts, say) : undefined, gesture: 'talk' }, 'auto')
  }
  await keep(question, locale, page)
  // It knows a part of the answer: he says that part, and Adham says the rest.
  if (said) return finish({ text: said, handOver: true, gesture: 'talk' }, 'auto')
  return noAnswer()
}
