// The faces live in src/styles/fonts.css and public/fonts. Only what a language
// draws its first screen with is preloaded; every other file is fetched when a
// glyph asks for it (a heading in the other script, a bold weight, the mono).

const FIRST_SCREEN_FONTS: Record<'en' | 'ar', readonly string[]> = {
  en: ['baloo-bhaijaan-2-latin.v1.woff2', 'plex-sans-latin.v1.woff2'],
  ar: ['baloo-bhaijaan-2-arabic.v1.woff2', 'plex-sans-arabic-400-arabic.v1.woff2'],
}

/** Paths of the font files to preload for a locale. */
export function preloadedFonts(locale: string): string[] {
  return FIRST_SCREEN_FONTS[locale === 'ar' ? 'ar' : 'en'].map((file) => `/fonts/${file}`)
}
