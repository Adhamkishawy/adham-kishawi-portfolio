'use client'

import { useState } from 'react'
import { ArrowRight, ChevronLeft, ChevronRight, Layers, Sparkles } from 'lucide-react'

import BidiText from '@/components/portfolio/BidiText'
import { Link } from '@/i18n/navigation'
import type { PublicProjectCard } from '@/lib/content/projects-mapper'

interface FeaturedWorkCarouselProps {
  projects: PublicProjectCard[]
  exploreLabel: string
  prevLabel: string
  nextLabel: string
  categories: Record<string, string>
  isRtl: boolean
}

const CARD_THEMES = [
  {
    bg: 'linear-gradient(155deg, #dcc86e 0%, #c6c18d 55%, #b5b791 100%)',
    ink: '#171c26',
    mutedInk: 'rgba(23, 28, 38, 0.78)',
    pillBg: 'rgba(23, 28, 38, 0.1)',
    ctaBg: '#171c26',
    ctaInk: '#fdfaf3',
    accentLine: '#171c26',
  },
  {
    bg: 'linear-gradient(155deg, #df7d5e 0%, #cd5e42 58%, #b94b34 100%)',
    ink: '#ffffff',
    mutedInk: 'rgba(255, 255, 255, 0.86)',
    pillBg: 'rgba(255, 255, 255, 0.16)',
    ctaBg: '#ffffff',
    ctaInk: '#1b2029',
    accentLine: '#ffffff',
  },
  {
    bg: 'linear-gradient(155deg, #274782 0%, #234078 55%, #1c3362 100%)',
    ink: '#ffffff',
    mutedInk: 'rgba(255, 255, 255, 0.86)',
    pillBg: 'rgba(255, 255, 255, 0.15)',
    ctaBg: '#fbc548',
    ctaInk: '#171c26',
    accentLine: '#fbc548',
  },
  {
    bg: 'linear-gradient(155deg, #62845f 0%, #4e6f4c 58%, #3e5b3d 100%)',
    ink: '#ffffff',
    mutedInk: 'rgba(255, 255, 255, 0.86)',
    pillBg: 'rgba(255, 255, 255, 0.16)',
    ctaBg: '#ffffff',
    ctaInk: '#171c26',
    accentLine: '#ffffff',
  },
] as const

/**
 * Interactive 3D Perspective Fanned Coverflow Carousel for Home's Featured Projects
 * (inspired by Adham's tactile fanned showcase reference — textured paper grain,
 * crisp 3D side fan geometry, honest project previews/metrics, and keyboard + RTL
 * directional controls).
 */
export default function FeaturedWorkCarousel({
  projects,
  exploreLabel,
  prevLabel,
  nextLabel,
  categories,
  isRtl,
}: FeaturedWorkCarouselProps) {
  const [active, setActive] = useState(0)
  const count = projects.length
  if (count === 0) return null

  const step = (delta: number) => {
    setActive((prev) => (prev + delta + count) % count)
  }

  return (
    <div
      className="relative select-none"
      tabIndex={0}
      role="region"
      aria-roledescription="carousel"
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') {
          e.preventDefault()
          step(isRtl ? -1 : 1)
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault()
          step(isRtl ? 1 : -1)
        }
      }}
    >
      {/* 3D Perspective Stage */}
      <div
        className="relative mx-auto flex h-[28.5rem] w-full items-center justify-center overflow-hidden sm:h-[30rem]"
        style={{ perspective: '1350px' }}
      >
        {projects.map((project, index) => {
          // Circular shortest signed offset so 3+ cards fan cleanly on both sides
          let offset = index - active
          if (count > 2) {
            if (offset > count / 2) offset -= count
            if (offset < -count / 2) offset += count
          }
          const abs = Math.abs(offset)
          const isCenter = offset === 0
          const visualSign = isRtl ? -1 : 1
          const dirOffset = offset * visualSign

          const translateX = abs === 0 ? 0 : dirOffset * (abs === 1 ? 56 : 94)
          const translateZ = abs === 0 ? 0 : abs === 1 ? -96 : -180
          const rotateY = abs === 0 ? 0 : dirOffset * -17
          const scale = abs === 0 ? 1 : abs === 1 ? 0.86 : 0.72
          const opacity = abs === 0 ? 1 : abs === 1 ? 0.94 : 0.72
          const zIndex = 30 - abs * 8

          const theme = CARD_THEMES[index % CARD_THEMES.length]!
          const categoryLabel = categories[project.category] ?? project.category

          return (
            <article
              key={project.slug}
              data-reveal-fan={translateX}
              onClick={() => {
                if (!isCenter) setActive(index)
              }}
              style={{
                background: theme.bg,
                color: theme.ink,
                zIndex,
                opacity,
                transform: `translate3d(${translateX}%, 0, ${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`,
                transformStyle: 'preserve-3d',
              }}
              className={`studio-paper-grain absolute flex h-[26.5rem] w-[min(86vw,21.5rem)] flex-col overflow-hidden rounded-[1.5rem] border border-black/15 p-5 shadow-[0_24px_52px_-20px_rgba(15,20,31,0.42)] transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none sm:h-[28rem] sm:w-[23.5rem] sm:p-6 ${
                isCenter ? 'cursor-default' : 'cursor-pointer hover:opacity-100'
              }`}
            >
              {/* Top row: Category pill + year + subtle minimalist icon */}
              <div className="relative z-10 flex items-center justify-between gap-2 text-xs font-medium">
                <span
                  style={{ backgroundColor: theme.pillBg, color: theme.ink }}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1"
                >
                  <Layers aria-hidden="true" className="size-3.5 opacity-80" />
                  <span>{categoryLabel}</span>
                </span>
                <span className="inline-flex items-center gap-1.5" style={{ color: theme.mutedInk }}>
                  {project.year ? <BidiText text={project.year} /> : null}
                  <Sparkles aria-hidden="true" className="size-3.5 opacity-80" />
                </span>
              </div>

              {/* Visual window: cover artwork OR metric centerpiece */}
              {project.coverImage ? (
                <div
                  dir="ltr"
                  className="relative z-10 mt-3.5 aspect-[16/9] w-full shrink-0 overflow-hidden rounded-xl border border-black/15 bg-black/10 shadow-sm"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={project.coverImage.src}
                    alt={project.coverImage.alt}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                </div>
              ) : null}

              {/* Editorial title + outcome + signature curve accent */}
              <div className="relative z-10 mt-3.5 flex flex-1 flex-col gap-1.5">
                <h3 className="font-[family-name:var(--font-display)] text-lg leading-snug font-semibold sm:text-xl">
                  <Link
                    href={`/work/${project.slug}`}
                    style={{ color: theme.ink }}
                    className="underline-offset-4 hover:underline"
                    tabIndex={isCenter ? 0 : -1}
                  >
                    {project.title}
                  </Link>
                </h3>
                <p
                  className="line-clamp-2 text-xs leading-relaxed sm:text-[0.8125rem]"
                  style={{ color: theme.mutedInk }}
                >
                  {project.outcomeHeadline || project.summary}
                </p>

                {project.primaryMetric ? (
                  <div className="mt-auto flex items-end justify-between gap-3 pt-2">
                    <div>
                      <p className="font-[family-name:var(--font-display)] text-xl leading-none font-semibold sm:text-2xl">
                        <BidiText text={project.primaryMetric.value} />
                      </p>
                      <p className="mt-1 text-[0.7rem]" style={{ color: theme.mutedInk }}>
                        {project.primaryMetric.label}
                      </p>
                    </div>
                    <svg
                      viewBox="0 0 80 20"
                      aria-hidden="true"
                      className="h-4 w-16 shrink-0 opacity-75"
                      fill="none"
                    >
                      <path
                        d="M2 15 Q 24 14, 42 8 T 76 5"
                        stroke={theme.accentLine}
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                      <circle cx="48" cy="7" r="2.6" fill={theme.accentLine} />
                    </svg>
                  </div>
                ) : null}
              </div>

              {/* Footer bar: top 2 skill chips + Explore pill CTA on center card */}
              <div className="relative z-10 mt-3 flex items-center justify-between gap-2 pt-2">
                <div className="flex flex-wrap gap-1.5">
                  {project.skills.slice(0, 2).map((skill) => (
                    <span
                      key={skill.slug}
                      style={{ backgroundColor: theme.pillBg, color: theme.ink }}
                      className="rounded-full px-2.5 py-0.5 text-[0.7rem] font-medium"
                    >
                      <bdi>{skill.name}</bdi>
                    </span>
                  ))}
                </div>
                {isCenter ? (
                  <Link
                    href={`/work/${project.slug}`}
                    style={{ backgroundColor: theme.ctaBg, color: theme.ctaInk }}
                    className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold shadow-sm transition-transform duration-150 hover:-translate-y-0.5"
                  >
                    <span>{exploreLabel}</span>
                    <ArrowRight aria-hidden="true" className="size-3.5 rtl:rotate-180" />
                  </Link>
                ) : null}
              </div>
            </article>
          )
        })}
      </div>

      {/* Controls bar: Previous · Progress Dots · Next */}
      {count > 1 ? (
        <div className="mt-3 flex items-center justify-center gap-4">
          <button
            type="button"
            // The row already mirrors in RTL, so "previous" always steps back.
            onClick={() => step(-1)}
            aria-label={prevLabel}
            className="studio-nav-icon-btn inline-flex size-10 cursor-pointer items-center justify-center rounded-full"
          >
            <ChevronLeft aria-hidden="true" className="size-4 rtl:rotate-180" />
          </button>

          <div className="flex items-center gap-2">
            {projects.map((p, idx) => (
              <button
                key={p.slug}
                type="button"
                aria-label={p.title}
                aria-current={idx === active ? 'true' : 'false'}
                onClick={() => setActive(idx)}
                className={`h-2.5 cursor-pointer rounded-full transition-all duration-200 ${
                  idx === active
                    ? 'w-7 bg-accent'
                    : 'w-2.5 bg-ink/25 hover:bg-ink/45'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => step(1)}
            aria-label={nextLabel}
            className="studio-nav-icon-btn inline-flex size-10 cursor-pointer items-center justify-center rounded-full"
          >
            <ChevronRight aria-hidden="true" className="size-4 rtl:rotate-180" />
          </button>
        </div>
      ) : null}
    </div>
  )
}
