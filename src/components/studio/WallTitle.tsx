import InkWords from '@/components/studio/InkWords'
import type { StationId } from '@/lib/studio-day'

interface WallTitleProps {
  station: StationId
  title: string
  line: string
}

/**
 * The name of the next section, written large on the studio wall while the
 * camera walks up to it (specs/012-room-objects US5). Without it the walk
 * passed bare wall and furniture with nothing to read.
 *
 * It repeats the section's own `<h2>` for the eye only, so it is hidden from
 * assistive technology, and it exists only where the living room runs beside
 * the copy (globals.css → "The section's name on the wall").
 */
export default function WallTitle({ station, title, line }: WallTitleProps) {
  return (
    <div aria-hidden="true" data-wall-title={station} className="wall-title">
      <p className="wall-title-name">
        <InkWords text={title} />
      </p>
      <p className="wall-title-line">{line}</p>
    </div>
  )
}
