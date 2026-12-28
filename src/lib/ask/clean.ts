import { MAX_FAQ_QUERY } from '@/lib/faq-search'

/** The longest answer he gives (specs/014-companion-guide FR-002). */
export const MAX_ANSWER = 420

/** A question as it arrives: one line, no control characters, at most 200 letters. */
export function cleanQuestion(value: unknown): string {
  if (typeof value !== 'string') return ''
  return value
    .replace(/[\p{Cc}\p{Cf}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_FAQ_QUERY)
}

/**
 * A question as it is kept (FR-005): addresses, links and anything long enough
 * to be a phone or an account number are taken out before it is stored.
 */
export function withoutTraces(question: string): string {
  return question
    .replace(/[^\s@]+@[^\s@]+/g, '…')
    .replace(/(?:https?:\/\/|www\.)\S+/gi, '…')
    .replace(/@[\w.]{3,}/g, '…')
    .replace(/[+(]?[\d\u0660-\u0669\u06F0-\u06F9][\d\u0660-\u0669\u06F0-\u06F9\s().-]{5,}[\d\u0660-\u0669\u06F0-\u06F9]/g, '…')
    .trim()
}

const DIGIT = '[\\d\\u0660-\\u0669]'
const CURRENCY =
  '(?:\\$|€|£|usd|eur|egp|sar|aed|dollars?|euros?|pounds?|riyals?|dirhams?|دولار|جنيه|ريال|درهم|يورو)'
const AMOUNT = new RegExp(
  `${CURRENCY}\\s*${DIGIT}|${DIGIT}[\\d\\u0660-\\u0669.,٬٫]*\\s*(?:k|ألف|الف|آلاف|الاف)?\\s*${CURRENCY}`,
  'iu',
)

/** Decision 3: no sentence with an amount of money ever leaves the site. */
export const namesMoney = (text: string): boolean => AMOUNT.test(text)

export interface ModelReply {
  known: boolean
  /** False when the question has nothing to do with Adham or his work. */
  onTopic: boolean
  answer: string
  place?: string
}

/** The JSON the model was asked for, or null when it is anything else. */
export function readModelReply(raw: string): ModelReply | null {
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  let data: unknown
  try {
    data = JSON.parse(raw.slice(start, end + 1))
  } catch {
    return null
  }
  if (!data || typeof data !== 'object') return null
  const { known, on_topic: onTopic, answer, place } = data as Record<string, unknown>
  if (typeof known !== 'boolean' || typeof answer !== 'string') return null
  return {
    known,
    onTopic: onTopic !== false,
    answer: plain(answer),
    place: typeof place === 'string' && place !== '' && place !== 'none' ? place : undefined,
  }
}

/** Plain words: no markdown, no links, cut at a sentence when it is too long. */
function plain(text: string): string {
  const clean = text
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/(?:https?:\/\/|www\.)\S+/gi, '')
    .replace(/[*_`#>]+/g, '')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/\n{2,}/g, '\n')
    .trim()
  if (clean.length <= MAX_ANSWER) return clean
  const cut = clean.slice(0, MAX_ANSWER)
  const stop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('؟ '), cut.lastIndexOf('! '), cut.lastIndexOf('? '))
  return stop > MAX_ANSWER / 2 ? cut.slice(0, stop + 1) : `${cut.slice(0, cut.lastIndexOf(' '))}…`
}
