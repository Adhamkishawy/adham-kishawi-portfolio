import { ArrowRight, BookOpen } from 'lucide-react'

import BidiText from '@/components/portfolio/BidiText'
import { Link } from '@/i18n/navigation'
import type { HomeExperienceEntry } from '@/lib/content/content-mappers'

import SplitWords from './SplitWords'

interface FramesExperienceProps {
  entries: HomeExperienceEntry[]
  heading: string
  fullStoryLabel: string
  story: {
    kicker: string
    heading: string
    ctaLabel: string
  }
}

/**
 * The Home `frames` station: the wall of framed moments. A compact experience
 * timeline (role, organization, dates, one line — from the dashboard's
 * `timeline-entries`) with a "Full story" link to /about, beside a slim
 * teaser for the illustrated story on /about#studio-story. One section, one
 * station; the Home page falls back to the full StoryTeaserBand while no
 * experience entry is published.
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
      className="mx-auto w-full max-w-[60rem]"
    >
      <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-start lg:gap-12">
        <div className="wrap-anywhere">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2
              id="experience-heading"
              className="font-[family-name:var(--font-display)] text-2xl font-semibold tracking-[-0.015em] text-ink sm:text-3xl"
            >
              <SplitWords text={heading} />
            </h2>
            <Link
              href="/about"
              data-reveal-lead
              className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-accent underline-offset-4 hover:underline"
            >
              <span>{fullStoryLabel}</span>
              <ArrowRight aria-hidden="true" className="size-4 rtl:rotate-180" />
            </Link>
          </div>

          <ol className="mt-6 flex list-none flex-col gap-0 border-s border-ink-line/20 p-0">
            {entries.map((entry) => (
              <li key={entry.id} data-reveal-item className="relative ps-6 pb-6 last:pb-0">
                <span
                  aria-hidden="true"
                  className="absolute -start-[5px] top-2 size-2.5 rounded-full border-2 border-accent bg-bg"
                />
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold text-ink">
                    {entry.title}
                    <span aria-hidden="true" className="font-normal text-muted"> · </span>
                    <span className="sr-only">, </span>
                    <span className="font-medium text-ink/85">{entry.organization}</span>
                  </h3>
                  <p className="text-sm text-muted tabular-nums">
                    <BidiText text={entry.timeframe} />
                  </p>
                </div>
                {entry.line ? (
                  <p className="mt-1.5 max-w-[60ch] text-pretty text-sm leading-relaxed text-muted sm:text-[0.9375rem]">
                    {entry.line}
                  </p>
                ) : null}
              </li>
            ))}
          </ol>
        </div>

        {/* The illustrated story, kept as a slim framed teaser. */}
        <Link
          href="/about#studio-story"
          data-reveal-item
          className="group studio-card flex items-center gap-4 p-4 sm:p-5 lg:flex-col lg:items-start"
        >
          <span
            dir="ltr"
            aria-hidden="true"
            className="relative block h-20 w-24 shrink-0 lg:h-36 lg:w-full"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/studio/comic/panel-desk.jpg"
              alt=""
              width={640}
              height={426}
              loading="lazy"
              decoding="async"
              className="absolute top-2 start-0 h-[78%] w-[62%] -rotate-3 rounded-lg border-[1.5px] border-ink-line object-cover shadow-[3px_4px_0_rgba(24,32,48,0.14)] transition-transform duration-300 group-hover:-rotate-6 motion-reduce:transition-none"
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/studio/comic/panel-night.jpg"
              alt=""
              width={640}
              height={426}
              loading="lazy"
              decoding="async"
              className="absolute top-0 end-0 h-[86%] w-[62%] rotate-3 rounded-lg border-[1.5px] border-ink-line object-cover shadow-[3px_4px_0_rgba(24,32,48,0.16)] transition-transform duration-300 group-hover:rotate-6 motion-reduce:transition-none"
            />
          </span>
          <span className="flex min-w-0 flex-col gap-1.5 text-start">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-accent">
              <BookOpen aria-hidden="true" className="size-3.5" />
              <span>{story.kicker}</span>
            </span>
            <span className="text-pretty font-[family-name:var(--font-display)] text-base font-semibold leading-snug text-ink">
              {story.heading}
            </span>
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent underline-offset-4 group-hover:underline">
              <span>{story.ctaLabel}</span>
              <ArrowRight aria-hidden="true" className="size-4 rtl:rotate-180" />
            </span>
          </span>
        </Link>
      </div>
    </section>
  )
}
