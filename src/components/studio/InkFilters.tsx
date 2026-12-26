import { HEAD_SETS, HEAD_WORDS, INK_DRY, INK_NEXT, INK_START } from './ink-timing'

/** How far the ink runs at its wettest: in px for the letter size it is used on. */
const RUN = {
  /** The name on the house wall. */
  name: { spread: 90, blur: 14, grain: '0.02 0.028' },
  /** Page titles and section headings. */
  heading: { spread: 62, blur: 9, grain: '0.032 0.045' },
} as const

type Run = (typeof RUN)[keyof typeof RUN]

function Soak({ id, run, seed, begin }: { id: string; run: Run; seed: number; begin: string }) {
  const timing = {
    dur: `${INK_DRY}s`,
    begin,
    fill: 'freeze',
    calcMode: 'spline',
    keyTimes: '0;1',
    keySplines: '0.16 0.7 0.3 1',
  } as const
  return (
    <filter id={id} x="-30%" y="-40%" width="160%" height="180%" colorInterpolationFilters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency={run.grain} numOctaves={3} seed={seed} result="fibre" />
      <feDisplacementMap in="SourceGraphic" in2="fibre" scale={run.spread} xChannelSelector="R" yChannelSelector="G" result="spread">
        <animate attributeName="scale" values={`${run.spread};0`} {...timing} />
      </feDisplacementMap>
      <feGaussianBlur in="spread" stdDeviation={run.blur} result="soft">
        <animate attributeName="stdDeviation" values={`${run.blur};0`} {...timing} />
      </feGaussianBlur>
      <feComponentTransfer in="soft">
        <feFuncA type="linear" slope={2.6} intercept={-0.42}>
          <animate attributeName="slope" values="2.6;1" {...timing} />
          <animate attributeName="intercept" values="-0.42;0" {...timing} />
        </feFuncA>
      </feComponentTransfer>
    </filter>
  )
}

function Wet({ id, scale, blur, grain }: { id: string; scale: number; blur: number; grain: string }) {
  return (
    <filter id={id} x="-30%" y="-40%" width="160%" height="180%" colorInterpolationFilters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency={grain} numOctaves={3} seed={4} result="fibre" />
      <feDisplacementMap in="SourceGraphic" in2="fibre" scale={scale} xChannelSelector="R" yChannelSelector="G" result="spread" />
      <feGaussianBlur in="spread" stdDeviation={blur} result="soft" />
      <feComponentTransfer in="soft">
        <feFuncA type="linear" slope={2.2} intercept={-0.3} />
      </feComponentTransfer>
    </filter>
  )
}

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
 * Reduced motion never uses them (globals.css).
 */
export default function InkFilters({ opening = 'heading' }: { opening?: keyof typeof RUN }) {
  return (
    <svg aria-hidden="true" focusable="false" width="0" height="0" className="absolute">
      <defs>
        {Array.from({ length: HEAD_WORDS }, (_, i) => (
          <Soak key={i} id={`ink-soak-${i}`} run={RUN[opening]} seed={i + 2} begin={`${INK_START + i * INK_NEXT}s`} />
        ))}
        {Array.from({ length: HEAD_SETS * HEAD_WORDS }, (_, i) => (
          <Soak
            key={i}
            id={`ink-head-${Math.floor(i / HEAD_WORDS)}-${i % HEAD_WORDS}`}
            run={RUN.heading}
            seed={i + 3}
            begin="indefinite"
          />
        ))}
        <Wet id="ink-wet" scale={26} blur={4.5} grain={RUN.name.grain} />
        <Wet id="ink-wet-head" scale={13} blur={2.3} grain={RUN.heading.grain} />
      </defs>
    </svg>
  )
}
