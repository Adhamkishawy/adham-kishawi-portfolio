import { resolveStudioSlot, type StudioPropSlotId } from '@/lib/studio-assets'

function viewBoxForSlot(slot: StudioPropSlotId): string {
  const [w, h] = resolveStudioSlot(slot).defaultAspectRatio
    .split('/')
    .map((n) => Number.parseInt(n.trim(), 10) * 4)
  return `0 0 ${w} ${h}`
}

const INK = 'var(--ink-line)'

/** Cel-shaded studio monitor ornament (Home & `/work` lead card). */
function FeaturedMonitorArt() {
  return (
    <g stroke={INK} strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M142 138 L134 162 H186 L178 138 Z" fill="var(--khaki)" />
      <rect x="108" y="160" width="104" height="10" rx="5" fill="var(--brown)" />
      <rect x="64" y="26" width="192" height="114" rx="14" fill="var(--surface)" />
      <rect x="76" y="38" width="168" height="90" rx="8" fill="#1b263b" stroke="none" />
      <line x1="94" y1="62" x2="174" y2="62" stroke="#fbc548" strokeWidth="6" />
      <line x1="94" y1="84" x2="210" y2="84" stroke="#7fc9f0" strokeWidth="5" />
      <line x1="94" y1="104" x2="156" y2="104" stroke="#ec6c54" strokeWidth="5" />
    </g>
  )
}

/** Cel-shaded shelf & swaying sprout ornament (Home & Resume skills). */
function SkillsShelfArt() {
  return (
    <g stroke={INK} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
      <rect x="44" y="146" width="232" height="14" rx="5" fill="var(--brown)" />
      <rect x="74" y="54" width="24" height="92" rx="5" fill="#5ca6e2" />
      <rect x="104" y="40" width="28" height="106" rx="5" fill="var(--accent)" />
      <rect x="138" y="62" width="24" height="84" rx="5" fill="#ec6c54" />
      <g className="studio-plant-sway">
        <path d="M214 128 C 204 102, 206 78, 224 68 C 232 88, 232 110, 214 128 Z" fill="#428458" />
        <path d="M222 128 C 228 106, 242 94, 256 90 C 248 110, 238 122, 222 128 Z" fill="#6f9f6a" />
      </g>
      <path d="M200 128 H240 L234 146 H206 Z" fill="var(--khaki)" />
    </g>
  )
}

/** Cel-shaded workflow pinboard ornament (Services work process). */
function ProcessBoardArt() {
  return (
    <g stroke={INK} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
      <rect x="58" y="34" width="90" height="66" rx="10" fill="var(--surface)" />
      <rect x="72" y="50" width="54" height="8" rx="4" fill="#fbc548" stroke="none" />
      <rect x="72" y="68" width="64" height="8" rx="4" fill="#7fc9f0" stroke="none" />
      <rect x="172" y="68" width="90" height="66" rx="10" fill="var(--season-soft)" />
      <rect x="186" y="84" width="56" height="8" rx="4" fill="var(--accent)" stroke="none" />
      <rect x="186" y="102" width="46" height="8" rx="4" fill="#428458" stroke="none" />
      <path d="M148 66 C 162 66, 158 100, 172 100" fill="none" stroke="var(--accent)" strokeDasharray="6 7" />
    </g>
  )
}

/** Cel-shaded postcard quote frame ornament (Home testimonials strip). */
function TestimonialsCardsArt() {
  return (
    <g stroke={INK} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
      <rect x="78" y="42" width="168" height="100" rx="12" fill="var(--surface)" />
      <circle cx="108" cy="70" r="10" fill="#fbc548" />
      <line x1="128" y1="70" x2="206" y2="70" stroke="var(--accent)" strokeWidth="5" />
      <line x1="104" y1="98" x2="218" y2="98" stroke={INK} strokeOpacity="0.45" />
      <line x1="104" y1="118" x2="184" y2="118" stroke={INK} strokeOpacity="0.35" />
    </g>
  )
}

/** Cel-shaded wall calendar ornament (About & Resume timelines). */
function TimelineCalendarArt() {
  return (
    <g stroke={INK} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
      <rect x="64" y="34" width="144" height="118" rx="12" fill="var(--surface)" />
      <path d="M64 46 C 64 38, 70 34, 76 34 H196 C 202 34, 208 38, 208 46 V68 H64 Z" fill="#ec6c54" />
      <circle cx="104" cy="108" r="10" fill="#fbc548" />
      <circle cx="144" cy="108" r="10" fill="#5ca6e2" />
      <circle cx="176" cy="108" r="7" fill="#6f9f6a" />
    </g>
  )
}

/** Cel-shaded desk portrait frame ornament (About photo). */
function AboutPhotoArt() {
  return (
    <g stroke={INK} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
      <rect x="72" y="28" width="128" height="128" rx="14" fill="var(--khaki)" />
      <rect x="86" y="42" width="100" height="100" rx="8" fill="#8bc8ee" />
      <circle cx="136" cy="80" r="18" fill="#fbc548" />
      <path d="M104 138 C 104 114, 168 114, 168 138 Z" fill="#428458" />
    </g>
  )
}

/** Cel-shaded FAQ notebook & bookmark ornament (FAQ & Services FAQ). */
function FaqNotebookArt() {
  return (
    <g stroke={INK} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
      <rect x="82" y="28" width="156" height="124" rx="12" fill="var(--surface)" />
      <rect x="82" y="28" width="22" height="124" rx="6" fill="var(--accent)" />
      <line x1="122" y1="64" x2="206" y2="64" stroke="#ec6c54" strokeWidth="6" />
      <line x1="122" y1="92" x2="214" y2="92" stroke="#5ca6e2" strokeWidth="5" />
      <line x1="122" y1="118" x2="184" y2="118" stroke={INK} strokeOpacity="0.45" />
    </g>
  )
}

/** Cel-shaded waxed correspondence envelope & coffee stamp (Home contact band). */
function ContactDeskArt() {
  return (
    <g stroke={INK} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
      <rect x="68" y="42" width="184" height="108" rx="12" fill="var(--khaki)" />
      <path d="M72 50 L160 108 L248 50" fill="#fffdf9" />
      <circle cx="160" cy="108" r="14" fill="#ec6c54" />
    </g>
  )
}

/** Cel-shaded perspective woven studio kilim rug + resting drafting pencil (SiteFooter). */
function FooterDoormatArt() {
  return (
    <g stroke={INK} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
      {/* Ground floor shadow beneath the woven rug */}
      <polygon points="34,112 68,36 412,36 446,112" fill={INK} opacity="0.16" stroke="none" />

      {/* Braided cotton tassels along slanted left & right rug edges */}
      <path d="M56 44 H40 M50 57 H32 M44 70 H26 M38 83 H20 M33 96 H16" strokeWidth="2.8" />
      <path d="M424 44 H440 M430 57 H448 M436 70 H454 M442 83 H460 M447 96 H464" strokeWidth="2.8" />

      {/* Perspective woven outer terracotta kilim border */}
      <polygon points="62,28 418,28 448,104 32,104" fill="#ec6c54" />

      {/* Inner cream oatmeal rug field */}
      <polygon points="82,38 398,38 422,94 58,94" fill="#f6efe2" strokeWidth="2.5" />

      {/* Inner cobalt woven border tracks */}
      <line x1="94" y1="45" x2="386" y2="45" stroke="#234078" strokeWidth="2.6" opacity="0.82" />
      <line x1="74" y1="87" x2="406" y2="87" stroke="#234078" strokeWidth="2.6" opacity="0.82" />

      {/* Flanking geometric kilim stepped diamonds (cobalt + sage) */}
      <polygon points="134,53 164,66 134,79 104,66" fill="#234078" strokeWidth="2.2" />
      <polygon points="134,59 148,66 134,73 120,66" fill="#7fb069" stroke="none" />

      <polygon points="346,53 376,66 346,79 316,66" fill="#234078" strokeWidth="2.2" />
      <polygon points="346,59 360,66 346,73 332,66" fill="#7fb069" stroke="none" />

      {/* Center hero studio medallion */}
      <polygon points="240,48 286,66 240,84 194,66" fill="#fbc548" strokeWidth="2.4" />
      <polygon points="240,56 264,66 240,76 216,66" fill="#ec6c54" strokeWidth="2" />
      <circle cx="240" cy="66" r="4" fill="#234078" stroke="none" />

      {/* Tactile studio detail: wooden drafting pencil resting casually on right rug edge */}
      <g transform="translate(362 84) rotate(-14)">
        <rect x="0" y="0" width="58" height="10" rx="2" fill="#fbc548" strokeWidth="2.4" />
        <rect x="-8" y="0" width="10" height="10" rx="2" fill="#ec6c54" strokeWidth="2.4" />
        <line x1="2" y1="0" x2="2" y2="10" strokeWidth="2" />
        <polygon points="58,0 70,5 58,10" fill="#f3dfc1" strokeWidth="2.2" />
        <polygon points="65,2.9 70,5 65,7.1" fill={INK} stroke="none" />
      </g>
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
