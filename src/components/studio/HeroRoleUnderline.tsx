interface HeroRoleUnderlineProps {
  text: string
  className?: string
}

/**
 * One hand-inked stroke under Adham's role line in the Hero.
 *
 * Pure markup + CSS (no client JS): the stroke is an inline SVG stretched to
 * the text width (`vector-effect: non-scaling-stroke` keeps the nib constant),
 * drawn ONCE from the inline-start edge by a `clip-path` keyframe that plays
 * from first paint (`.hero-role-underline` in globals.css). With JS off or
 * under reduced motion it simply renders drawn. Replaces the earlier
 * rough-notation scribble, which waited for hydration + webfonts and drew a
 * double, jittery line.
 */
export default function HeroRoleUnderline({ text, className }: HeroRoleUnderlineProps) {
  return (
    <span className={className ? `relative ${className}` : 'relative'}>
      {text}
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 200 10"
        preserveAspectRatio="none"
        className="hero-role-underline pointer-events-none absolute inset-x-0 top-full h-[0.42em] w-full overflow-visible"
      >
        <path
          d="M2 6.6 C 38 4.4, 82 3.5, 120 4.7 S 178 6.8, 198 4.3"
          fill="none"
          stroke="#ec6c54"
          strokeWidth="2.5"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </span>
  )
}
