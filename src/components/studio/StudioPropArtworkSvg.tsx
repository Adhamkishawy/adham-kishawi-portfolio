import { resolveStudioSlot, type StudioPropSlotId } from '@/lib/studio-assets'

function viewBoxForSlot(slot: StudioPropSlotId): string {
  const [w, h] = resolveStudioSlot(slot).defaultAspectRatio
    .split('/')
    .map((n) => Number.parseInt(n.trim(), 10) * 4)
  return `0 0 ${w} ${h}`
}

const INK = 'var(--ink-line)'

/** Monitor bezel + desk baseline (Home & `/work` lead featured project). */
function FeaturedMonitorArt() {
  return (
    <g>
      <rect x="20" y="140" width="280" height="12" rx="4" fill="var(--khaki)" stroke={INK} strokeWidth="2.4" />
      <rect x="36" y="152" width="10" height="18" fill="var(--brown)" stroke={INK} strokeWidth="2.4" />
      <rect x="274" y="152" width="10" height="18" fill="var(--brown)" stroke={INK} strokeWidth="2.4" />
      <rect x="64" y="16" width="192" height="108" rx="10" fill="var(--surface)" stroke={INK} strokeWidth="2.5" />
      <rect x="78" y="30" width="164" height="80" rx="4" fill="var(--season-soft)" stroke={INK} strokeWidth="2.2" />
      <rect x="92" y="44" width="80" height="10" rx="3" fill="var(--season)" />
      <rect x="92" y="62" width="128" height="7" rx="3" fill="var(--brown)" />
      <rect x="92" y="76" width="104" height="7" rx="3" fill="var(--brown)" />
      <rect x="196" y="92" width="32" height="8" rx="4" fill="var(--accent)" />
      <rect x="144" y="124" width="32" height="10" fill="var(--brown)" stroke={INK} strokeWidth="2.4" />
      <rect x="116" y="130" width="88" height="10" rx="5" fill="var(--brown)" stroke={INK} strokeWidth="2.4" />
    </g>
  )
}

/** Shelf plank + potted plant + book spines (Home & Resume grouped skills). */
function SkillsShelfArt() {
  return (
    <g>
      <rect x="36" y="88" width="240" height="12" rx="3" fill="var(--brown)" stroke={INK} strokeWidth="2.4" />
      <rect x="72" y="146" width="200" height="12" rx="3" fill="var(--brown)" stroke={INK} strokeWidth="2.4" />
      <rect x="56" y="52" width="14" height="36" rx="2" fill="var(--season)" stroke={INK} strokeWidth="2.2" />
      <rect x="74" y="46" width="14" height="42" rx="2" fill="var(--khaki)" stroke={INK} strokeWidth="2.2" />
      <rect x="92" y="56" width="14" height="32" rx="2" fill="var(--accent)" stroke={INK} strokeWidth="2.2" />
      <path d="M116 88 L128 48 L142 52 L132 88 Z" fill="var(--surface)" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
      <rect x="96" y="132" width="40" height="7" rx="2" fill="var(--accent)" stroke={INK} strokeWidth="2.2" />
      <rect x="99" y="124" width="34" height="7" rx="2" fill="var(--khaki)" stroke={INK} strokeWidth="2.2" />
      <ellipse cx="246" cy="108" rx="7" ry="14" transform="rotate(-18 246 108)" fill="var(--season-soft)" stroke={INK} strokeWidth="2.2" />
      <ellipse cx="262" cy="106" rx="7" ry="15" transform="rotate(14 262 106)" fill="var(--season-soft)" stroke={INK} strokeWidth="2.2" />
      <ellipse cx="254" cy="100" rx="6" ry="16" fill="var(--season-soft)" stroke={INK} strokeWidth="2.2" />
      <path d="M240 122 L268 122 L263 146 L245 146 Z" fill="var(--season)" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
    </g>
  )
}

/** Cork board + pushpin step frame (Services work process). */
function ProcessBoardArt() {
  return (
    <g>
      <rect x="44" y="14" width="232" height="130" rx="10" fill="var(--khaki)" stroke={INK} strokeWidth="2.5" />
      <rect x="54" y="24" width="212" height="110" rx="6" fill="none" stroke="var(--brown)" strokeWidth="2.2" />
      <rect x="74" y="42" width="84" height="54" rx="5" fill="var(--surface)" stroke={INK} strokeWidth="2.2" />
      <rect x="86" y="54" width="46" height="6" rx="3" fill="var(--season)" />
      <rect x="86" y="68" width="60" height="5" rx="2.5" fill="var(--brown)" />
      <rect x="86" y="78" width="52" height="5" rx="2.5" fill="var(--brown)" />
      <circle cx="116" cy="42" r="6" fill="var(--accent)" stroke={INK} strokeWidth="2.2" />
      <path d="M158 78 Q164 86 170 88" fill="none" stroke="var(--brown)" strokeWidth="2.2" strokeDasharray="2 6" strokeLinecap="round" />
      <rect x="170" y="66" width="84" height="54" rx="5" fill="var(--surface)" stroke={INK} strokeWidth="2.2" />
      <rect x="182" y="78" width="46" height="6" rx="3" fill="var(--season)" />
      <rect x="182" y="92" width="60" height="5" rx="2.5" fill="var(--brown)" />
      <rect x="182" y="102" width="52" height="5" rx="2.5" fill="var(--brown)" />
      <circle cx="212" cy="66" r="6" fill="var(--season)" stroke={INK} strokeWidth="2.2" />
    </g>
  )
}

/** Pinned postcard framing (Home testimonials strip). */
function TestimonialsCardsArt() {
  return (
    <g>
      <g transform="rotate(-7 160 96)">
        <rect x="88" y="52" width="150" height="96" rx="6" fill="var(--season-soft)" stroke={INK} strokeWidth="2.4" />
        <rect x="106" y="80" width="80" height="6" rx="3" fill="var(--brown)" />
        <rect x="106" y="96" width="62" height="6" rx="3" fill="var(--brown)" />
      </g>
      <rect x="118" y="42" width="150" height="96" rx="6" fill="var(--surface)" stroke={INK} strokeWidth="2.5" />
      <circle cx="193" cy="42" r="7" fill="var(--accent)" stroke={INK} strokeWidth="2.4" />
      <rect x="136" y="62" width="86" height="7" rx="3.5" fill="var(--brown)" />
      <rect x="136" y="78" width="70" height="7" rx="3.5" fill="var(--brown)" />
      <rect x="136" y="94" width="52" height="7" rx="3.5" fill="var(--season)" />
      <rect x="232" y="108" width="24" height="22" rx="2" fill="var(--season)" stroke={INK} strokeWidth="2.2" />
      <rect x="237" y="113" width="14" height="12" rx="1" fill="var(--season-soft)" />
    </g>
  )
}

/** Wall calendar motif (About & Resume timelines). */
function TimelineCalendarArt() {
  const cells = []
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      const marked = row === 1 && col === 2
      cells.push(
        <rect
          key={`${row}-${col}`}
          x={71 + col * 34}
          y={78 + row * 26}
          width={28}
          height={20}
          rx={3}
          fill={marked ? 'var(--accent)' : 'var(--season-soft)'}
          stroke={INK}
          strokeWidth="2.2"
        />,
      )
    }
  }

  return (
    <g>
      <rect x="88" y="18" width="10" height="22" rx="5" fill="none" stroke="var(--brown)" strokeWidth="2.4" />
      <rect x="174" y="18" width="10" height="22" rx="5" fill="none" stroke="var(--brown)" strokeWidth="2.4" />
      <rect x="52" y="34" width="168" height="126" rx="8" fill="var(--surface)" stroke={INK} strokeWidth="2.5" />
      <path
        d="M62 34 H210 Q220 34 220 44 V66 H52 V44 Q52 34 62 34 Z"
        fill="var(--season)"
        stroke={INK}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <rect x="76" y="46" width="56" height="8" rx="4" fill="var(--on-season)" />
      {cells}
      <path d="M52 146 L68 160 L52 160 Z" fill="var(--brown)" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
    </g>
  )
}

/** Desk photo frame (About portrait). */
function AboutPhotoArt() {
  return (
    <g>
      <rect x="40" y="152" width="192" height="10" rx="4" fill="var(--khaki)" stroke={INK} strokeWidth="2.4" />
      <rect x="60" y="34" width="152" height="118" rx="8" fill="var(--brown)" stroke={INK} strokeWidth="2.5" />
      <rect x="76" y="50" width="120" height="86" rx="3" fill="var(--surface)" stroke={INK} strokeWidth="2.2" />
      <circle cx="136" cy="88" r="17" fill="var(--season-soft)" stroke={INK} strokeWidth="2.2" />
      <path
        d="M104 136 Q104 110 136 108 Q168 110 168 136 Z"
        fill="var(--season)"
        stroke={INK}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <circle cx="196" cy="48" r="9" fill="var(--accent)" stroke={INK} strokeWidth="2.2" />
    </g>
  )
}

/** Spiral notebook motif (FAQ page & Services FAQ strip). */
function FaqNotebookArt() {
  const ringYs = [34, 62, 90, 118, 146]
  return (
    <g>
      <rect x="76" y="18" width="176" height="140" rx="8" fill="var(--surface)" stroke={INK} strokeWidth="2.5" />
      {ringYs.map((y) => (
        <rect
          key={y}
          x="68"
          y={y}
          width="18"
          height="9"
          rx="4.5"
          fill="var(--surface)"
          stroke="var(--brown)"
          strokeWidth="2.2"
        />
      ))}
      <rect x="106" y="40" width="96" height="10" rx="5" fill="var(--season)" />
      <rect x="106" y="64" width="120" height="7" rx="3.5" fill="var(--brown)" />
      <rect x="106" y="82" width="104" height="7" rx="3.5" fill="var(--brown)" />
      <rect x="106" y="100" width="116" height="7" rx="3.5" fill="var(--brown)" />
      <rect x="106" y="118" width="88" height="7" rx="3.5" fill="var(--brown)" />
      <path
        d="M228 18 L252 18 L252 52 L240 42 L228 52 Z"
        fill="var(--accent)"
        stroke={INK}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
    </g>
  )
}

/** Mailbox & phone desk vignette (Home closing contact band). */
function ContactDeskArt() {
  return (
    <g>
      <rect x="24" y="140" width="288" height="12" rx="4" fill="var(--khaki)" stroke={INK} strokeWidth="2.4" />
      <path
        d="M56 96 Q56 74 78 74 L118 74 Q140 74 140 96 L140 132 L56 132 Z"
        fill="var(--accent)"
        stroke={INK}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <rect x="76" y="88" width="44" height="7" rx="3.5" fill="var(--surface)" stroke={INK} strokeWidth="2.2" />
      <path d="M88 132 L88 140 M108 132 L108 140" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M140 88 L154 84" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      <rect x="146" y="72" width="16" height="12" rx="2" fill="var(--season)" stroke={INK} strokeWidth="2.2" />
      <path
        d="M196 140 L196 116 Q196 104 210 104 L262 104 Q276 104 276 116 L276 140 Z"
        fill="var(--season)"
        stroke={INK}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <circle cx="236" cy="122" r="10" fill="var(--surface)" stroke={INK} strokeWidth="2.2" />
      <rect x="198" y="74" width="16" height="22" rx="7" fill="var(--brown)" stroke={INK} strokeWidth="2.4" />
      <rect x="258" y="74" width="16" height="22" rx="7" fill="var(--brown)" stroke={INK} strokeWidth="2.4" />
      <rect x="206" y="78" width="60" height="16" rx="8" fill="var(--brown)" stroke={INK} strokeWidth="2.4" />
    </g>
  )
}

/** Studio doormat accent (SiteFooter). */
function FooterDoormatArt() {
  return (
    <g>
      <rect x="20" y="24" width="344" height="64" rx="10" fill="var(--khaki)" stroke={INK} strokeWidth="2.5" />
      <rect
        x="34"
        y="38"
        width="316"
        height="36"
        rx="6"
        fill="none"
        stroke={INK}
        strokeWidth="2.2"
        strokeDasharray="1 7"
        strokeLinecap="round"
      />
      <path d="M64 44 L84 56 L64 68" fill="none" stroke="var(--season)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M100 44 L120 56 L100 68" fill="none" stroke="var(--season)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M136 44 L156 56 L136 68" fill="none" stroke="var(--accent)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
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
