/** How long a word takes to dry, and the wait before the next one (seconds). */
const DRY = 1.7
const NEXT = 0.28
const WORDS = 2

/**
 * The ink of InkWords, once per page: a word's blurred, roughened shape is
 * pushed through a threshold, so its edge spreads like a drop in paper fibre.
 * `#ink-soak-N` dries by itself (SMIL, from the first paint, no JavaScript);
 * `#ink-wet` is the wet state under the pointer. Reduced motion never uses
 * them (globals.css).
 */
export default function InkFilters() {
  return (
    <svg aria-hidden="true" focusable="false" width="0" height="0" className="absolute">
      <defs>
        {Array.from({ length: WORDS }, (_, i) => {
          const timing = {
            dur: `${DRY}s`,
            begin: `${0.15 + i * NEXT}s`,
            fill: 'freeze',
            calcMode: 'spline',
            keyTimes: '0;1',
            keySplines: '0.16 0.7 0.3 1',
          } as const
          return (
            <filter key={i} id={`ink-soak-${i}`} x="-30%" y="-40%" width="160%" height="180%" colorInterpolationFilters="sRGB">
              <feTurbulence type="fractalNoise" baseFrequency="0.02 0.028" numOctaves={3} seed={i + 2} result="fibre" />
              <feDisplacementMap in="SourceGraphic" in2="fibre" scale={90} xChannelSelector="R" yChannelSelector="G" result="spread">
                <animate attributeName="scale" values="90;0" {...timing} />
              </feDisplacementMap>
              <feGaussianBlur in="spread" stdDeviation={14} result="soft">
                <animate attributeName="stdDeviation" values="14;0" {...timing} />
              </feGaussianBlur>
              <feComponentTransfer in="soft">
                <feFuncA type="linear" slope={2.6} intercept={-0.42}>
                  <animate attributeName="slope" values="2.6;1" {...timing} />
                  <animate attributeName="intercept" values="-0.42;0" {...timing} />
                </feFuncA>
              </feComponentTransfer>
            </filter>
          )
        })}
        <filter id="ink-wet" x="-30%" y="-40%" width="160%" height="180%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.02 0.028" numOctaves={3} seed={4} result="fibre" />
          <feDisplacementMap in="SourceGraphic" in2="fibre" scale={26} xChannelSelector="R" yChannelSelector="G" result="spread" />
          <feGaussianBlur in="spread" stdDeviation={4.5} result="soft" />
          <feComponentTransfer in="soft">
            <feFuncA type="linear" slope={2.2} intercept={-0.3} />
          </feComponentTransfer>
        </filter>
      </defs>
    </svg>
  )
}
