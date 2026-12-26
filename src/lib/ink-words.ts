const ARABIC = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/

/**
 * The pieces a heading is inked in (InkWords): whole words, never letters,
 * because Arabic letters are joined. Each piece is laid out on its own, so in
 * an Arabic heading neighbours in another script ("React Native") stay one
 * piece; apart they would swap places.
 */
export function inkWords(text: string): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean)
  if (!ARABIC.test(text)) return words
  const pieces: string[] = []
  let foreign = false
  for (const word of words) {
    const before = foreign
    foreign = !ARABIC.test(word)
    if (foreign && before) pieces[pieces.length - 1] += ` ${word}`
    else pieces.push(word)
  }
  return pieces
}
