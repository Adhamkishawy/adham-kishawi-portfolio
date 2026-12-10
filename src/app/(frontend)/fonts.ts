// Self-hosted at build time via next/font/google (no runtime requests to Google).
// Restricted to Latin and Arabic subsets to keep font downloads small.
// The root layout applies `fontVariables` to <html> (wired in a later task).

import {
  Baloo_Bhaijaan_2,
  IBM_Plex_Mono,
  IBM_Plex_Sans,
  IBM_Plex_Sans_Arabic,
} from 'next/font/google'

export const display = Baloo_Bhaijaan_2({
  subsets: ['latin', 'arabic'],
  variable: '--font-display',
  display: 'swap',
})

export const bodyLatin = IBM_Plex_Sans({
  subsets: ['latin'],
  variable: '--font-body-latin',
  display: 'swap',
})

export const bodyArabic = IBM_Plex_Sans_Arabic({
  weight: ['400', '500', '700'],
  subsets: ['arabic', 'latin'],
  variable: '--font-body-arabic',
  display: 'swap',
})

export const mono = IBM_Plex_Mono({
  weight: ['400', '500'],
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
  preload: false,
})

export const fontVariables = [
  display.variable,
  bodyLatin.variable,
  bodyArabic.variable,
  mono.variable,
].join(' ')
