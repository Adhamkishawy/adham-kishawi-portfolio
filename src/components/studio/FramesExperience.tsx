import BidiText from '@/components/portfolio/BidiText'
import { Link } from '@/i18n/navigation'
import type { HomeExperienceEntry } from '@/lib/content/content-mappers'

import SplitWords from './SplitWords'

interface FramesExperienceProps {
  entries: HomeExperienceEntry[]
  heading: string
  fullStoryLabel: string
  story: {
    heading: string
    ctaLabel: string
  }
}

/**
 * The Home `frames` station: where he has worked (role, organization, dates,
 * one line — from the dashboard's `timeline-entries`) with a link to /about,
 * then the illustrated story as two framed panels linking to
 * /about#studio-story. One section, one station; the Home page falls back to
 * the full StoryTeaserBand while no experience entry is published.
 */
export default function FramesExperience({
  entries,
  heading,
  fullStoryLabel,
  story,
}: FramesExperienceProps) {
  return (
    <section
      id="experience"
      aria-labelledby="experience-heading"
      data-reveal
      data-station="frames"
      className="station-section wrap-anywhere"
    >
      <h2 id="experience-heading" className="station-heading">
        <SplitWords text={heading} />
      </h2>

      <ol className="mt-8 flex list-none flex-col gap-9 p-0 sm:mt-10">
        {entries.map((entry) => (
          <li key={entry.id} data-reveal-item>
            <h3 className="font-[family-name:var(--font-display)] text-2xl leading-snug font-semibold text-ink sm:text-3xl">
              {entry.title}
              <span className="sr-only">, </span>
              <span className="block text-lg font-medium text-accent sm:text-xl">
                <bdi>{entry.organization}</bdi>
              </span>
            </h3>
            <p className="mt-1.5 text-sm text-muted tabular-nums">
              <BidiText text={entry.timeframe} />
            </p>
            {entry.line ? (
              <p className="mt-3 max-w-[56ch] text-pretty text-base leading-relaxed text-ink/90">
                {entry.line}
              </p>
            ) : null}
          </li>
        ))}
      </ol>

      <p data-reveal-lead className="mt-5">
        <Link href="/about" className="station-link">
          {fullStoryLabel}
        </Link>
      </p>

      <Link href="/about#studio-story" data-reveal-item className="story-frames group">
        <span dir="ltr" aria-hidden="true" className="story-frames-art">
          {['desk', 'night'].map((panel) => (
            // eslint-disable-next-line @next/next/no-img-element -- static art, sized by CSS
            <img
              key={panel}
              src={`/studio/comic/panel-${panel}.webp`}
              alt=""
              width={640}
              height={426}
              loading="lazy"
              decoding="async"
            />
          ))}
        </span>
        <span className="mt-5 block font-[family-name:var(--font-display)] text-xl leading-snug font-semibold text-balance text-ink sm:text-2xl">
          {story.heading}
        </span>
        <span className="station-link mt-1">{story.ctaLabel}</span>
      </Link>
    </section>
  )
}
