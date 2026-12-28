/**
 * US2 (FR-013, batch 7): pure helpers for the bilingual instant FAQ search.
 * No DOM, no React — covered by `tests/unit/faq-search.test.ts`.
 *
 * Matching is script-aware but locale-agnostic: Latin and Arabic text are
 * normalized to the same comparable form, so `أدهم` finds `ادهم` and `على`
 * finds `علي`.
 */

/** Score for a token found in the normalized question. */
const QUESTION_TOKEN_WEIGHT = 3
/** Extra score when the token starts a question word (prefix match). */
const QUESTION_WORD_START_BONUS = 1
/** Score for a token found in the normalized answer. */
const ANSWER_TOKEN_WEIGHT = 1
/** Boost when the normalized question equals the whole normalized query. */
const QUESTION_EXACT_BOOST = 4
/** Boost when every query token appears in the question (substring match). */
const QUESTION_SUBSTRING_BOOST = 2

/** Longest question the FAQ search (and its `?q=` URL) accepts. */
export const MAX_FAQ_QUERY = 200

/** Read `?q=` safely: a string (first one if repeated), trimmed, capped. */
export function readFaqQuery(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value
  return typeof raw === 'string' ? raw.trim().slice(0, MAX_FAQ_QUERY) : ''
}

/**
 * Normalize mixed English/Arabic text for searching: lowercase, strip Arabic
 * diacritics and tatweel, unify hamza carriers (`أإآ` → `ا`), ta marbuta
 * (`ة` → `ه`) and alif maqsura (`ى` → `ي`), turn punctuation and symbols
 * into spaces, then collapse and trim whitespace.
 */
export function normalizeFaqText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[ً-ٰٟ]/g, '')
    .replace(/ـ/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    // Arabic-Indic and Persian digits → ASCII, so `3` finds `٣` and back.
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Filler words dropped from a query (feature 009, "Ask me"): visitors type
 * whole questions ("how much does a website cost?"), and requiring "does" or
 * "a" to appear would sink good answers. English, Egyptian Arabic (already
 * normalized: hamza carriers → ا, ة → ه, ى → ي) and Franco-Arabic. If every
 * token is filler the original tokens are kept.
 */
const STOPWORDS = new Set(
  normalizeFaqText(
    [
      'a an the is are am be was were do does did you your yours i me my we our can could would will',
      'should how what which who whom when where why to of in on at for with and or but it its this that',
      'there here please tell about from by as if so any some get',
      'في من على عن الي الى هل ما ماذا ايه إيه انت انتي انا احنا يا و او ده دي دا اللي هو هي مع لو عشان علشان',
      'ممكن عايز عايزه محتاج بتاع بتاعك اي أي',
      'eh ehh enta enty ana e7na ya fe fi men 3la 3ala 3an hal law 3ashan mmkn momken 3ayez 3ayz',
    ].join(' '),
  ).split(' '),
)

/**
 * Synonym groups: a query token in a group matches any member, so English,
 * Arabic and Franco spellings find the same answer. Members are normalized
 * like the text they are matched against.
 */
const ALIAS_GROUPS: readonly string[][] = [
  'price prices pricing cost costs much budget rate rates fee fees quote سعر اسعار تكلفه تكاليف ميزانيه كام بكام se3r s3r as3ar taklfa taklefa bkam kam',
  'time timeline duration long weeks week days deadline وقت مده اسبوع اسابيع ياخد wa2t wa2et modda modet',
  'website websites site sites web project projects موقع مواقع مشروع مشاريع mawke3 mawqe3 mawk3 mawaqe3 mashroo3 mashro3',
  'arabic rtl عربي عربيه 3arabi 3araby',
  'edit update manage dashboard cms admin تعديل اعدل لوحه داشبورد ta3deel a3del',
  'ai artificial ذكاء اصطناعي',
  'start begin process steps ابدا نبدا ابتدي nebda2 abda2',
  'technology technologies tech stack tools framework frameworks تقنيات تكنولوجيا ادوات',
  'hire hiring job employ employment توظيف وظيفه شغل sho8l shoghl',
].map((group) => normalizeFaqText(group).split(' '))

/**
 * A token and its forms without common Arabic proclitics (`ال`, `وال`, `بال`,
 * `فال`, `كال`, `لل`, then one of `و ب ف ل ك`), so `الموقع` and `بالموقع`
 * both reach `موقع`. Only stripped while at least two letters remain.
 */
export function baseForms(token: string): string[] {
  const forms = [token]
  for (const prefix of ['وال', 'بال', 'فال', 'كال', 'لل', 'ال']) {
    if (token.startsWith(prefix) && token.length - prefix.length >= 2) {
      forms.push(token.slice(prefix.length))
      break
    }
  }
  const last = forms[forms.length - 1]!
  if (/^[وبفلك]/.test(last) && last.length >= 4) forms.push(last.slice(1))
  return forms
}

/** The alternatives a query token may match: its alias group, or its base forms. */
function alternatives(token: string): string[] {
  const forms = baseForms(token)
  for (const form of forms) {
    for (const group of ALIAS_GROUPS) {
      if (group.includes(form)) return group
    }
  }
  return forms
}

/** Unique non-empty tokens of the normalized query, in first-seen order. */
export function queryTokens(query: string): string[] {
  const seen = new Set<string>()
  const tokens: string[] = []
  for (const token of normalizeFaqText(query).split(' ')) {
    if (token !== '' && !seen.has(token)) {
      seen.add(token)
      tokens.push(token)
    }
  }
  const meaningful = tokens.filter((token) => !STOPWORDS.has(token))
  return meaningful.length > 0 ? meaningful : tokens
}

/** Arabic articles, joined particles and verb prefixes (`بتسعر` is a form of `سعر`). */
const PROCLITICS = '(?:[وف]?(?:ال|بال|كال|لل|[بلكه]?[تينا]?))'

/**
 * True when `word` stands at the start of a word of `text`; an Arabic word may
 * carry an article or a joined particle first. `whole` also requires it to end
 * there. (Normalized words hold only letters and digits: safe in a RegExp.)
 */
function startsWordIn(text: string, word: string, whole = false): boolean {
  return new RegExp(`(?:^| )${PROCLITICS}${word}${whole ? '(?= |$)' : ''}`, 'u').test(text)
}

/**
 * First alternative of `token` found in `text`, if any. What the visitor typed
 * may be part of a word ("script" finds TypeScript, "pri" finds pricing). A
 * synonym we add on their behalf must start a word, and a short Latin one must
 * be the word: otherwise "ai" would answer with "availability".
 */
export function matchIn(text: string, token: string): string | undefined {
  const typed = new Set(baseForms(token))
  return alternatives(token).find((alt) =>
    typed.has(alt)
      ? (alt.length >= 4 && text.includes(alt)) || startsWordIn(text, alt)
      : startsWordIn(text, alt, /^[a-z0-9]{1,3}$/.test(alt)),
  )
}

/** Share of query tokens an entry must match when no entry matches them all. */
const RELAXED_MATCH_SHARE = 0.6

/** True when `token` matches at a word start (string start or after a space). */
function isWordStart(normalizedText: string, token: string): boolean {
  return normalizedText.startsWith(token) || normalizedText.includes(` ${token}`)
}

/**
 * Filter FAQ entries down to those matching every query token (AND match in
 * the normalized `question + ' ' + answer`), ranked by relevance: question
 * matches outweigh answer matches, word-start matches get a small bonus, and
 * an exact / full-substring question match gets the largest boost. Ties keep
 * the original order. An empty or punctuation-only query returns a copy of
 * `entries` untouched.
 */
export function filterFaqEntries<T extends { id: string; question: string; answer: string }>(
  entries: readonly T[],
  query: string,
): T[] {
  const tokens = queryTokens(query)
  if (tokens.length === 0) return [...entries]

  const scored: Array<{ entry: T; score: number; index: number; matched: number }> = []

  entries.forEach((entry, index) => {
    const question = normalizeFaqText(entry.question)
    const answer = normalizeFaqText(entry.answer)
    const haystack = `${question} ${answer}`

    let score = 0
    let matched = 0
    for (const token of tokens) {
      if (!matchIn(haystack, token)) continue
      matched += 1
      const inQuestion = matchIn(question, token)
      if (inQuestion) {
        score += QUESTION_TOKEN_WEIGHT
        if (isWordStart(question, inQuestion)) score += QUESTION_WORD_START_BONUS
      }
      if (matchIn(answer, token)) score += ANSWER_TOKEN_WEIGHT
    }
    if (matched === 0) return

    if (question === tokens.join(' ')) {
      score += QUESTION_EXACT_BOOST
    } else if (tokens.every((token) => matchIn(question, token))) {
      score += QUESTION_SUBSTRING_BOOST
    }

    scored.push({ entry, score, index, matched })
  })

  // AND match first; when nothing matches every token of a longer question,
  // accept entries that match most of them (60 %), still ranked by score.
  const all = scored.filter((s) => s.matched === tokens.length)
  const needed = Math.ceil(tokens.length * RELAXED_MATCH_SHARE)
  const pool =
    all.length > 0 || tokens.length < 2 ? all : scored.filter((s) => s.matched >= needed)

  return pool
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((s) => s.entry)
}

/**
 * Filters every topic group and orders the groups by their best answer: the
 * topic holding the globally best-ranked entry comes first, ties keep the
 * original topic order. Groups with no match are dropped.
 */
export function rankFaqGroups<
  E extends { id: string; question: string; answer: string },
  G extends { entries: readonly E[] },
>(groups: readonly G[], query: string): Array<G & { entries: E[] }> {
  const rank = new Map<string, number>()
  filterFaqEntries(
    groups.flatMap((group) => group.entries),
    query,
  ).forEach((entry, position) => rank.set(entry.id, position))

  const best = (entries: readonly E[]) =>
    Math.min(...entries.map((entry) => rank.get(entry.id) ?? Number.POSITIVE_INFINITY))

  return groups
    .map((group, index) => {
      const entries = filterFaqEntries(group.entries, query)
      return { group: { ...group, entries }, index, best: best(entries) }
    })
    .filter((item) => item.group.entries.length > 0)
    .sort((a, b) => a.best - b.best || a.index - b.index)
    .map((item) => item.group)
}
