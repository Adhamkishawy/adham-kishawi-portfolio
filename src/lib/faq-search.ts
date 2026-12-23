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

/** Unique non-empty tokens of the normalized query, in first-seen order. */
function queryTokens(query: string): string[] {
  const seen = new Set<string>()
  const tokens: string[] = []
  for (const token of normalizeFaqText(query).split(' ')) {
    if (token !== '' && !seen.has(token)) {
      seen.add(token)
      tokens.push(token)
    }
  }
  return tokens
}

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

  const scored: Array<{ entry: T; score: number; index: number }> = []

  entries.forEach((entry, index) => {
    const question = normalizeFaqText(entry.question)
    const answer = normalizeFaqText(entry.answer)

    const haystack = `${question} ${answer}`
    if (!tokens.every((token) => haystack.includes(token))) return

    let score = 0
    for (const token of tokens) {
      if (question.includes(token)) {
        score += QUESTION_TOKEN_WEIGHT
        if (isWordStart(question, token)) score += QUESTION_WORD_START_BONUS
      }
      if (answer.includes(token)) score += ANSWER_TOKEN_WEIGHT
    }

    if (question === tokens.join(' ')) {
      score += QUESTION_EXACT_BOOST
    } else if (tokens.every((token) => question.includes(token))) {
      score += QUESTION_SUBSTRING_BOOST
    }

    scored.push({ entry, score, index })
  })

  return scored
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((scored) => scored.entry)
}
