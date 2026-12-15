import { resolveStudioSlot, type StudioPropSlotId } from '@/lib/studio-assets'

function viewBoxForSlot(slot: StudioPropSlotId): string {
  const [w, h] = resolveStudioSlot(slot).defaultAspectRatio
    .split('/')
    .map((n) => Number.parseInt(n.trim(), 10) * 4)
  return `0 0 ${w} ${h}`
}

const LINE = 'var(--ink)'

/** Minimalist monitor line-art emblem (Home & `/work` lead featured project). */
function FeaturedMonitorArt() {
  return (
    <g fill="none" stroke={LINE} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" opacity="0.55">
      <rect x="64" y="28" width="192" height="112" rx="12" />
      <line x1="92" y1="62" x2="174" y2="62" stroke="var(--accent)" />
      <line x1="92" y1="84" x2="210" y2="84" />
      <line x1="92" y1="104" x2="160" y2="104" />
      <path d="M138 140 L132 162 M182 140 L188 162 M104 162 L216 162" />
    </g>
  )
}

/** Minimalist shelf & bookmark monogram (Home & Resume grouped skills). */
function SkillsShelfArt() {
  return (
    <g fill="none" stroke={LINE} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" opacity="0.55">
      <line x1="48" y1="148" x2="272" y2="148" />
      <rect x="76" y="54" width="24" height="94" rx="4" />
      <rect x="108" y="42" width="26" height="106" rx="4" stroke="var(--accent)" />
      <rect x="142" y="64" width="22" height="84" rx="4" />
      <path d="M210 148 Q216 112 246 106 Q242 136 210 148 Z" />
    </g>
  )
}

/** Minimalist process blueprint nodes (Services work process). */
function ProcessBoardArt() {
  return (
    <g fill="none" stroke={LINE} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" opacity="0.55">
      <rect x="62" y="34" width="84" height="62" rx="8" />
      <rect x="174" y="72" width="84" height="62" rx="8" stroke="var(--accent)" />
      <path d="M146 65 C162 65 158 103 174 103" strokeDasharray="6 8" />
    </g>
  )
}

/** Minimalist quotation frame (Home testimonials strip). */
function TestimonialsCardsArt() {
  return (
    <g fill="none" stroke={LINE} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" opacity="0.55">
      <rect x="84" y="44" width="160" height="96" rx="10" />
      <line x1="112" y1="74" x2="188" y2="74" stroke="var(--accent)" />
      <line x1="112" y1="98" x2="212" y2="98" />
    </g>
  )
}

/** Minimalist timeline grid mark (About & Resume timelines). */
function TimelineCalendarArt() {
  return (
    <g fill="none" stroke={LINE} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" opacity="0.55">
      <rect x="64" y="36" width="144" height="116" rx="10" />
      <line x1="64" y1="72" x2="208" y2="72" />
      <circle cx="104" cy="108" r="8" stroke="var(--accent)" />
      <circle cx="144" cy="108" r="8" />
    </g>
  )
}

/** Minimalist studio portrait frame (About portrait). */
function AboutPhotoArt() {
  return (
    <g fill="none" stroke={LINE} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" opacity="0.55">
      <rect x="76" y="32" width="120" height="120" rx="12" />
      <circle cx="136" cy="78" r="18" />
      <path d="M104 134 C104 114 168 114 168 134" stroke="var(--accent)" />
    </g>
  )
}

/** Minimalist index notebook mark (FAQ page & Services FAQ strip). */
function FaqNotebookArt() {
  return (
    <g fill="none" stroke={LINE} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" opacity="0.55">
      <rect x="84" y="28" width="152" height="124" rx="10" />
      <line x1="116" y1="64" x2="196" y2="64" stroke="var(--accent)" />
      <line x1="116" y1="92" x2="206" y2="92" />
      <line x1="116" y1="120" x2="176" y2="120" />
    </g>
  )
}

/** Minimalist correspondence envelope line-art (Home closing contact band). */
function ContactDeskArt() {
  return (
    <g fill="none" stroke={LINE} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" opacity="0.55">
      <rect x="72" y="44" width="176" height="104" rx="10" />
      <path d="M76 52 L160 106 L244 52" stroke="var(--accent)" />
    </g>
  )
}

/** Minimalist studio baseline divider (SiteFooter). */
function FooterDoormatArt() {
  return (
    <g fill="none" stroke={LINE} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" opacity="0.45">
      <line x1="40" y1="56" x2="344" y2="56" strokeDasharray="8 10" />
      <circle cx="192" cy="56" r="10" stroke="var(--accent)" />
    </g>
  )
}

function PropArt({ slot }: { slot: StudioPropSlotId }) {
  switch (slot) {
    case 'prop-featured-monitor':
      return <FeaturedMonitorArt />
    case 'prop-skills-shelf':
      return <SkillsShelfArt />
    case 'prop-process-board':
      return <ProcessBoardArt />
    case 'prop-testimonials-cards':
      return <TestimonialsCardsArt />
    case 'prop-timeline-calendar':
      return <TimelineCalendarArt />
    case 'prop-about-photo':
      return <AboutPhotoArt />
    case 'prop-faq-notebook':
      return <FaqNotebookArt />
    case 'prop-contact-desk':
      return <ContactDeskArt />
    case 'prop-footer-doormat':
      return <FooterDoormatArt />
  }
}

/** Pure SVG definition for each reusable section prop — stringified by scripts/generate-studio-art-html.tsx. */
export function StudioPropSlotSvg({ slot }: { slot: StudioPropSlotId }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox={viewBoxForSlot(slot)}
      shapeRendering="geometricPrecision"
      className="h-auto w-full select-none"
    >
      <PropArt slot={slot} />
    </svg>
  )
}
