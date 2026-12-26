/** Pencil drawings for the way of working, one per step (scripts/prepare-steps.py). */
const SKETCHES = 4
const WIDTH = 480
const HEIGHT = 336

/**
 * The drawing on a step's note: a notebook and a phone for the call, the
 * pages to sign, the screen and the calendar, the finished site. Decoration
 * for the words under it. It is drawn from the start of the line to its end
 * once the list comes into view (`data-ink` on the list, InkPointer.tsx).
 */
export default function StepSketch({ index }: { index: number }) {
  if (index >= SKETCHES) return null
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a small, already sized drawing
    <img
      src={`/studio/scene/step-${index + 1}.webp`}
      alt=""
      width={WIDTH}
      height={HEIGHT}
      loading="lazy"
      decoding="async"
      className="step-sketch"
    />
  )
}
