/**
 * Asks the companion's model real questions with the starter content, to judge
 * its rules by eye (specs/014-companion-guide). Uses the free daily allocation
 * of the project's own Cloudflare account; prints no secret.
 *
 *   npx tsx scripts/try-companion-model.ts "do you build mobile games?" …
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'

import { config } from 'dotenv'

import { readModelReply } from '../src/lib/ask/clean'
import { modelRules } from '../src/lib/ask/facts'
import type { SiteFacts } from '../src/lib/ask/types'

config({ path: '.env.deploy' })
const read = (file: string) => JSON.parse(readFileSync(path.resolve('content/seed', file), 'utf8'))
const starter = read('starter-content.json')
const base = read('portfolio-content.json')
const settings = read('site-settings.json')

function facts(locale: 'en' | 'ar'): SiteFacts {
  const l = (value: { en: string; ar: string } | undefined) => value?.[locale] ?? ''
  const skills = base.skills.map((s: { slug: string; name: { en: string; ar: string } }) => ({ slug: s.slug, name: l(s.name) }))
  return {
    owner: { name: l(settings.owner.name), role: l(settings.owner.role), intro: l(settings.owner.intro) },
    availability: { status: settings.availability.status, note: l(settings.availability.note) },
    promise: locale === 'ar' ? 'بردّ عادةً خلال 24 ساعة.' : 'I usually reply within 24 hours.',
    story: l(base.aboutProfile.story),
    languages: [],
    services: starter.services.map((s: never, i: number) => {
      const service = s as Record<'title' | 'idealFor' | 'summary' | 'timelineEstimate', { en: string; ar: string }>
      return { id: String(i), title: l(service.title), idealFor: '', summary: l(service.summary), deliverables: [], timelineEstimate: l(service.timelineEstimate), featuredOnHome: true }
    }),
    projects: starter.projects.map((p: { slug: string; title: never; summary: never; skills?: string[] }) => ({
      slug: p.slug, category: 'web', featured: true, title: l(p.title), summary: l(p.summary), outcomeHeadline: '', year: '2026', skills: skills.slice(0, 4),
    })),
    skills,
    experience: [],
    education: [],
    steps: base.processSteps.map((s: { title: never; description: never }) => ({ title: l(s.title), description: l(s.description) })),
    faq: starter.faq.map((f: { topic: never; question: never; answer: never }, i: number) => ({ id: String(i), topic: f.topic, question: l(f.question), answer: l(f.answer), featuredOnServices: false })),
  }
}

async function main() {
  const url = `https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/run/@cf/google/gemma-4-26b-a4b-it`
  for (const question of process.argv.slice(2)) {
    const locale = /[\u0600-\u06ff]/.test(question) ? 'ar' : 'en'
    const started = Date.now()
    const response = await fetch(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        messages: [
          { role: 'system', content: modelRules(facts(locale), locale) },
          { role: 'user', content: question },
        ],
        max_completion_tokens: 320,
        temperature: 0.3,
        chat_template_kwargs: { enable_thinking: false },
        response_format: { type: 'json_object' },
      }),
    })
    const body = (await response.json()) as { errors?: unknown; result: Record<string, any> } // eslint-disable-line @typescript-eslint/no-explicit-any
    if (!response.ok) {
      console.log(response.status, JSON.stringify(body.errors))
      return
    }
    const { choices, response: text, usage } = body.result
    const raw = typeof text === 'string' ? text : (choices?.[0]?.message?.content ?? JSON.stringify(body.result))
    console.log(`\n${question}  (${Date.now() - started} ms, ${usage?.prompt_tokens}/${usage?.completion_tokens})`)
    console.log(readModelReply(raw) ?? `NOT JSON: ${raw.slice(0, 300)}`)
  }
}

void main()
