import { HEAD_SETS, HEAD_WORDS, INK_DRY, INK_NEXT, INK_START } from './ink-timing'

/** How far the ink runs at its wettest: in px for the letter size it is used on. */
const RUN = {
  /** The name on the house wall. */
  name: { spread: 90, blur: 14, grain: '0.02 0.028' },
  /** Page titles and section headings. */
  heading: { spread: 62, blur: 9, grain: '0.032 0.045' },
} as const

type Run = (typeof RUN)[keyof typeof RUN]

const BOX = 'x="-30%" y="-40%" width="160%" height="180%" color-interpolation-filters="sRGB"'

function soak(id: string, run: Run, seed: number, begin: string): string {
  const dry = (attribute: string, values: string) =>
    `<animate attributeName="${attribute}" values="${values}" dur="${INK_DRY}s" begin="${begin}" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines="0.16 0.7 0.3 1"/>`
  return (
    `<filter id="${id}" ${BOX}>` +
    `<feTurbulence type="fractalNoise" baseFrequency="${run.grain}" numOctaves="3" seed="${seed}" result="fibre"/>` +
    `<feDisplacementMap in="SourceGraphic" in2="fibre" scale="${run.spread}" xChannelSelector="R" yChannelSelector="G" result="spread">${dry('scale', `${run.spread};0`)}</feDisplacementMap>` +
    `<feGaussianBlur in="spread" stdDeviation="${run.blur}" result="soft">${dry('stdDeviation', `${run.blur};0`)}</feGaussianBlur>` +
    `<feComponentTransfer in="soft"><feFuncA type="linear" slope="2.6" intercept="-0.42">${dry('slope', '2.6;1')}${dry('intercept', '-0.42;0')}</feFuncA></feComponentTransfer>` +
    '</filter>'
  )
}

function wet(id: string, scale: number, blur: number, grain: string): string {
  return (
    `<filter id="${id}" ${BOX}>` +
    `<feTurbulence type="fractalNoise" baseFrequency="${grain}" numOctaves="3" seed="4" result="fibre"/>` +
    `<feDisplacementMap in="SourceGraphic" in2="fibre" scale="${scale}" xChannelSelector="R" yChannelSelector="G" result="spread"/>` +
    `<feGaussianBlur in="spread" stdDeviation="${blur}" result="soft"/>` +
    '<feComponentTransfer in="soft"><feFuncA type="linear" slope="2.2" intercept="-0.3"/></feComponentTransfer>' +
    '</filter>'
  )
}

const list = (count: number, one: (i: number) => string) => Array.from({ length: count }, (_, i) => one(i)).join('')

const openingDefs = (opening: keyof typeof RUN) =>
  list(HEAD_WORDS, (i) => soak(`ink-soak-${i}`, RUN[opening], i + 2, `${INK_START + i * INK_NEXT}s`))

const LATER_DEFS =
  list(HEAD_SETS * HEAD_WORDS, (i) =>
    soak(`ink-head-${Math.floor(i / HEAD_WORDS)}-${i % HEAD_WORDS}`, RUN.heading, i + 3, 'indefinite'),
  ) +
  wet('ink-wet', 26, 4.5, RUN.name.grain) +
  wet('ink-wet-head', 13, 2.3, RUN.heading.grain)

/**
 * The ink of InkWords, once per page: a word's blurred, roughened shape is
 * pushed through a threshold, so its edge spreads like a drop in paper fibre.
 *
 * - `#ink-soak-N` belongs to the page's opening title and dries by itself
 *   (SMIL, from the first paint, no JavaScript);
 * - `#ink-head-SET-N` belongs to the headings further down: InkPointer starts
 *   a set when a heading comes into view. Two sets, so two can dry at once;
 * - `#ink-wet` and `#ink-wet-head` are the wet state under the pointer.
 *
 * The first four stand before the title, and `InkFiltersLater` holds the others
 * after it: that much markup in front of it kept the title out of the first paint.
 *
 * Reduced motion never uses them (globals.css). Written as plain markup, all of
 * it from the constants above: over a hundred nodes that React need not start.
 */
export default function InkFilters({ opening = 'heading' }: { opening?: keyof typeof RUN }) {
  return <Defs markup={openingDefs(opening)} />
}

export function InkFiltersLater() {
  return <Defs markup={LATER_DEFS} />
}

function Defs({ markup }: { markup: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="0"
      height="0"
      className="absolute"
      dangerouslySetInnerHTML={{ __html: `<defs>${markup}</defs>` }}
    />
  )
}
