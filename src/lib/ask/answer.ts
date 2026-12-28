import { matchIn, normalizeFaqText, queryTokens } from '@/lib/faq-search'
import type { PublicFaqEntry } from '@/lib/content/content-mappers'
import { buildWorkHref } from '@/lib/work-filters'

import {
  SECTION_PLACES,
  type Place,
  type PlaceId,
  type ReadyAnswer,
  type Say,
  type SectionPlace,
  type SiteFacts,
} from './types'

/**
 * What a visitor's question means, and the answer the site already holds
 * (specs/014-companion-guide FR-001). Pure: no model, no store, no request.
 *
 * It answers only when it is sure. A question that says more than the rule
 * understands ("why React and not Vue?") returns null and goes on to the model.
 */

const words = (text: string) => new Set(normalizeFaqText(text).split(' '))

/** Words that carry no subject of their own beside a project, a skill or a place. */
const SMALL_TALK = words(
  [
    'show see view open look tell know use using used work worked works working experience experienced good',
    'made make built build done find where want like need love let go take page section list all latest best some more thing things have has got ever before really',
    'وريني ورينى فرجني شوف اشوف نشوف افتح كلمني احكيلي قولي عرفني بتعرف تعرف تعرفي عارف بتستخدم استخدمت اشتغلت بتشتغل شغال',
    'خبره خبرتك عندك علي ب شغل شغلك عملت عملتها بتعمل كويس حاجه حاجات كل صفحه قسم فين اروح خدني وديني احسن اخر تجربه قبل كده فعلا ازاي معاك معاكي بيك ليك كام',
    'warini wareny shof 3andak bt3raf bte3raf est5dmt',
  ].join(' '),
)

const PLACE_WORDS: Record<SectionPlace, Set<string>> = {
  projects: words('project projects portfolio work works case study studies مشروع مشاريع مشاريعك المشاريع شغلك اعمال اعمالك الاعمال mashare3 mashari3'),
  skills: words('skill skills stack technology technologies tech tools book books bookcase مهارات مهاراتك المهارات مهاره تقنيات التقنيات ادوات كتب الكتب المكتبه مكتبه'),
  services: words('service services offer offers خدمه خدمات خدماتك الخدمات بتقدم khadamat'),
  experience: words('experience career history jobs job worked خبره خبرتك الخبره خبرات خبراتك وظايف وظائف اشتغلت'),
  contact: words('contact whatsapp email mail phone number reach call message write talk تواصل اتواصل التواصل واتساب واتس ايميل ايميلك رقم رقمك تليفون موبايل اكلمك اكلم ابعت ابعتلك رساله اراسلك'),
  about: words('about story yourself bio عنك قصتك نفسك حكايتك'),
  resume: words('cv resume سيره ذاتيه السيره الذاتيه سيفي سي في'),
  faq: words('faq questions question اسئله الاسئله الشائعه شائعه'),
}

/** The order in which the places are tried: the narrow words before the wide ones. */
const PLACE_ORDER: SectionPlace[] = [
  'resume',
  'contact',
  'services',
  'skills',
  'faq',
  'about',
  'projects',
  'experience',
]

const MONEY = words(
  'price prices pricing priced cost costs budget fee fees quote charge expensive cheap سعر سعرك اسعار اسعارك السعر الاسعار بسعر تكلفه التكلفه تكاليف بكام يتكلف بيتكلف هيتكلف تتكلف ميزانيه الميزانيه تسعير غالي رخيص فلوس se3r s3r as3ar taklfa bkam',
)
const SALARY = words('salary salaries wage مرتب راتب مرتبك راتبك')
/** After these "كام" and "how much" count something that is not money. */
const COUNTED = words('سنه سنين يوم ايام اسبوع اسابيع شهر شهور مشروع مشاريع لغه مره ساعه time experience years work')

const isMoney = (text: string, tokens: readonly string[]): boolean => {
  if (tokens.some((token) => MONEY.has(token))) return true
  if (/(^| )how much (is|are|does|do|for|would|will|to)( |$)/.test(text)) {
    return !tokens.some((token) => COUNTED.has(token))
  }
  // "رقمك كام" asks for the number to call.
  if (tokens.some((token) => PLACE_WORDS.contact.has(token))) return false
  const list = text.split(' ')
  const at = list.findIndex((word) => word === 'كام' || word === 'kam')
  return at >= 0 && !COUNTED.has(list[at + 1] ?? '') && !/ (سنه|يوم|اسبوع|شهر)/.test(text)
}

const TIME =
  /(^| )(how long (does|do|will|would|is|to|for)|duration|timeline|turnaround|delivery time|how many (weeks|days|months)|كام (يوم|اسبوع|شهر)|(هي|بي|ي|هت|بت|ت)?اخد (وقت|قد|كام)|(هي|بي|ي|هت|بت|ت)?ستغرق|مده (التنفيذ|تنفيذ|المشروع|الموقع|الشغل)|(هيخلص|يخلص|بيخلص|هتخلص|تخلص|بتخلص) (في|امتي))( |$)/

const WALK = /(^| )(tour|walk me|show me around|around the studio|جوله|لففني|لفه في|فرجني علي (الاستوديو|المكان))( |$)/
const MESSAGE =
  /(^| )((write|prepare|help me write|draft) (a |the |my )?(message|brief)|(send|leave) (you |him |adham )?(a )?(message|note)|(اكتب|ابعت|اسيب)(لي|لك)? (رساله|الرساله)|جهز(لي)? (رساله|الرساله)|(عندي|عايز|محتاج) (مشروع|موقع|تطبيق|متجر)|i (have|need|want) (a |an )?(new )?(project|website|site|app|store|shop))( |$)/
const AVAILABLE = /(^| )(available|availability|free now|taking (on )?(work|projects|clients)|open to work|متاح|فاضي|متفرغ)( |$)/
const WHO = /^(who are you|who is adham|are you adham|انت مين|مين انت|مين ادهم|انت ادهم)( .{0,12})?$/
const ROBOT = /(^| )(are you (a )?(bot|robot|ai|real|human)|is this (a )?(bot|ai)|انت (بوت|روبوت|ذكاء|حقيقي|بني ادم))( |$)/
const HELLO = /^(hi|hello|hey|hey there|good (morning|evening)|سلام|السلام عليكم|سلام عليكم|اهلا|اهلا بيك|هاي|ازيك|عامل ايه|صباح الخير|مساء الخير|مرحبا)( ادهم| adham)?$/
const THANKS = /^(thanks|thank you|thx|great|nice|cool|شكرا|متشكر|تسلم|تمام|حلو|جميل|الف شكر)( .{0,14})?$/

/** `next js` inside `do you know next js well`: whole words only. */
const holds = (text: string, phrase: string) => phrase !== '' && ` ${text} `.includes(` ${phrase} `)

/** Arabic questions carry the article and joined letters: `الباك`, `بالرياكت`. */
const bare = (token: string) => token.replace(/^(?:وال|بال|فال|كال|لل|ال)(?=.{2})/, '')
const inSet = (set: ReadonlySet<string>, token: string) => set.has(token) || set.has(bare(token))

/** The question's own words, without `known` and without small talk. */
function rest(tokens: readonly string[], known: string, extra?: ReadonlySet<string>): string[] {
  const said = new Set(known.split(' '))
  return tokens.filter(
    (token) => !said.has(token) && !said.has(bare(token)) && !inSet(SMALL_TALK, token) && !(extra && inSet(extra, token)),
  )
}

/** A skill's name as people type it: `SQL / SQLite (D1)` is asked for as `sql`. */
function skillNames(name: string): string[] {
  const full = normalizeFaqText(name)
  const parts = name.split(/[/(),&]| and | و /).map(normalizeFaqText)
  const short = full.replace(/ (css|cms|js|workers)$/, '')
  return [...new Set([full, short, full.replace(/ js$/, 'js'), ...parts])].filter((part) => part.length > 1)
}

export function placeOf(id: string, facts: SiteFacts, say: Say): Place | undefined {
  if (id.startsWith('project:')) {
    const project = facts.projects.find(({ slug }) => slug === id.slice(8))
    return project && { id: `project:${project.slug}`, label: say('go.project', { name: project.title }), href: `/work/${project.slug}` }
  }
  if (id.startsWith('skill:')) {
    const skill = facts.skills.find(({ slug }) => slug === id.slice(6))
    return skill && { id: `skill:${skill.slug}`, label: say('go.skill', { name: skill.name }), href: buildWorkHref({ skill: skill.slug }) }
  }
  if (!(SECTION_PLACES as readonly string[]).includes(id)) return undefined
  const section = id as SectionPlace
  const href: Record<SectionPlace, string> = {
    projects: '/work',
    skills: '/work',
    services: '/services',
    experience: '/about',
    contact: '/contact',
    about: '/about',
    resume: '/resume',
    faq: '/faq',
  }
  return { id: section, label: say(`go.${section}`), href: href[section] }
}

/** The one place the question's words point at, if any. */
function placeNamed(tokens: readonly string[]): SectionPlace | undefined {
  return PLACE_ORDER.find((place) => tokens.some((token) => inSet(PLACE_WORDS[place], token)))
}

/** One line each; marked when there are several, so a long name that wraps still reads as one. */
const listed = (lines: readonly string[]): string =>
  lines.length > 1 ? lines.map((line) => `• ${line}`).join('\n') : lines.join('')

/** The usual duration of the services the question is about, one on each line. */
function durations(tokens: readonly string[], facts: SiteFacts): string {
  const timed = facts.services.filter((service) => service.timelineEstimate)
  const about = tokens.filter((token) => !MONEY.has(token) && !inSet(SMALL_TALK, token))
  const named = timed.filter((service) => {
    const title = normalizeFaqText(service.title)
    return about.some((token) => matchIn(title, token))
  })
  return listed((named.length > 0 ? named : timed).map((service) => `${service.title}: ${service.timelineEstimate}`))
}

/**
 * The FAQ entry that surely answers: every word of the question is in it, and
 * at least half of them in its question (or in the other ways to ask it that
 * Adham wrote in the dashboard).
 */
export function sureFaq(entries: readonly PublicFaqEntry[], tokens: readonly string[]): PublicFaqEntry | undefined {
  let best: { entry: PublicFaqEntry; asked: number } | undefined
  for (const entry of entries) {
    const asks = [entry.question, ...(entry.aliases ?? [])].map(normalizeFaqText)
    const answer = normalizeFaqText(entry.answer)
    for (const ask of asks) {
      const asked = tokens.filter((token) => matchIn(ask, token)).length
      const all = tokens.every((token) => matchIn(ask, token) || matchIn(answer, token))
      if (all && asked >= Math.ceil(tokens.length / 2) && asked > (best?.asked ?? 0)) best = { entry, asked }
    }
  }
  return best?.entry
}

export function readyAnswer(question: string, facts: SiteFacts, say: Say): ReadyAnswer | null {
  const text = normalizeFaqText(question)
  if (text === '') return null
  const tokens = queryTokens(question)
  const at = (id: PlaceId) => placeOf(id, facts, say)

  if (HELLO.test(text)) return { text: say('hello'), gesture: 'talk' }
  if (THANKS.test(text)) return { text: say('welcome'), gesture: 'thanks' }
  if (ROBOT.test(text)) return { text: say('robot'), gesture: 'talk' }
  if (WHO.test(text)) {
    return { text: `${say('who', { name: facts.owner.name, role: facts.owner.role })} ${facts.owner.intro}`.trim(), place: at('about'), gesture: 'talk' }
  }
  if (WALK.test(text)) return { text: say('walk'), start: 'walk', gesture: 'present' }

  // Decision 3: never a number; the usual duration, then Adham himself.
  if (tokens.some((token) => SALARY.has(token))) return { text: say('salary'), handOver: true, gesture: 'talk' }
  if (isMoney(text, tokens)) {
    const lines = durations(tokens, facts)
    return {
      text: lines ? `${say('price')}\n${lines}` : say('priceOnly'),
      place: at('services'),
      handOver: true,
      gesture: 'talk',
    }
  }
  if (TIME.test(text)) {
    const lines = durations(tokens, facts)
    if (lines) return { text: `${say('time')}\n${lines}`, place: at('services'), handOver: true, gesture: 'talk' }
  }
  if (MESSAGE.test(text) && rest(tokens, 'message brief note send leave رساله الرساله اكتب اكتبلك ابعت ابعتلك اسيب اسيبلك مشروع موقع تطبيق متجر project website site app store shop new جديد عندي').length === 0) {
    return { text: say('message'), start: 'message', gesture: 'talk' }
  }

  for (const project of facts.projects) {
    const title = normalizeFaqText(project.title)
    if (!holds(text, title)) continue
    if (rest(tokens, title, PLACE_WORDS.projects).length > 0) break
    return { text: project.summary, place: at(`project:${project.slug}`), gesture: 'present' }
  }

  const asked = facts.skills
    .flatMap((skill) => skillNames(skill.name).map((name) => ({ skill, name })))
    .filter(({ name }) => holds(text, name))
    .sort((a, b) => b.name.length - a.name.length)[0]
  if (asked && rest(tokens, asked.name, PLACE_WORDS.projects).length === 0) {
    const used = facts.projects.filter(({ skills }) => skills.some(({ slug }) => slug === asked.skill.slug))
    return {
      text: used.length
        ? say('skillUsed', { name: asked.skill.name, projects: listed(used.slice(0, 3).map(({ title }) => title)) })
        : say('skill', { name: asked.skill.name }),
      place: at(`skill:${asked.skill.slug}`),
      gesture: 'present',
    }
  }

  if (AVAILABLE.test(text)) {
    const { status, note } = facts.availability
    return { text: note || say(`availability.${status}`), handOver: status !== 'unavailable', gesture: 'talk' }
  }

  const named = placeNamed(tokens)
  const faq = sureFaq(facts.faq, tokens)
  // Which technologies: his own words say more than the shelf does.
  const inWords = named === 'skills' && faq
  if (named && !inWords && rest(tokens, '', PLACE_WORDS[named]).length === 0) {
    return {
      text: say(`here.${named}`, { promise: facts.promise }),
      place: at(named),
      handOver: named === 'contact',
      gesture: named === 'contact' ? 'talk' : 'present',
    }
  }

  if (faq) {
    return { text: faq.answer, place: named && at(named), handOver: faq.topic === 'freelance', gesture: 'talk' }
  }
  return null
}
