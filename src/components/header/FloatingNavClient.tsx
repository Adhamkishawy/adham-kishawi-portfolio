'use client'

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import { BriefcaseBusiness, FileText, PencilRuler, Send, UserRound } from 'lucide-react'
import { AnimatePresence, domAnimation, LazyMotion, m, MotionConfig } from 'motion/react'
import { annotate } from 'rough-notation'
import type { RoughAnnotation } from 'rough-notation/lib/model'

import { Link } from '@/i18n/navigation'
import { motionEnvironment, resolveStoryGate, type MotionGate } from '@/lib/motion-gating'

export type NavIconKey = 'work' | 'about' | 'services' | 'resume' | 'contact'

export interface FloatingNavLinkItem {
  href: '/work' | '/about' | '/services' | '/resume' | '/contact'
  label: string
  icon: NavIconKey
}

export function NavLinkIcon({ icon, className }: { icon: NavIconKey; className?: string }) {
  const props = {
    'aria-hidden': true as const,
    className: className ?? 'size-4 shrink-0',
    strokeWidth: 2.1,
  }
  switch (icon) {
    case 'work':
      return <BriefcaseBusiness {...props} />
    case 'about':
      return <UserRound {...props} />
    case 'services':
      return <PencilRuler {...props} />
    case 'resume':
      return <FileText {...props} />
    case 'contact':
      return <Send {...props} />
  }
}

function subscribeAppearance(onStoreChange: () => void): () => void {
  if (typeof document === 'undefined') return () => {}
  document.addEventListener('appearancechange', onStoreChange)
  return () => document.removeEventListener('appearancechange', onStoreChange)
}

function readAppearance(): string {
  if (typeof document === 'undefined') return 'day'
  return document.documentElement.dataset.appearance ?? 'day'
}

interface MobileMenuContextValue {
  open: boolean
  setOpen: React.Dispatch<React.SetStateAction<boolean>>
  gate: MotionGate
  appearance: string
}

const MobileMenuContext = createContext<MobileMenuContextValue | null>(null)

interface FloatingNavProviderProps {
  currentPath: string
  children: ReactNode
}

/**
 * Coordinates the `< lg` mobile menu toggle inside the floating pill with the
 * drawer rendered cleanly outside `FrostGlass`'s overflow-hidden wrapper, and
 * shares live `MotionGate` + `appearance` signals with `rough-notation` strokes.
 */
export function FloatingNavProvider({ currentPath, children }: FloatingNavProviderProps) {
  const [open, setOpen] = useState(false)
  const [gate, setGate] = useState<MotionGate>('static')
  const appearance = useSyncExternalStore(subscribeAppearance, readAppearance, () => 'day')
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const env = motionEnvironment()
    queueMicrotask(() => {
      setGate(resolveStoryGate(env.read()))
    })
    return env.subscribe((_gate, input) => setGate(resolveStoryGate(input)))
  }, [])

  useEffect(() => {
    queueMicrotask(() => setOpen(false))
  }, [currentPath])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    const onPointerDown = (event: PointerEvent) => {
      const el = containerRef.current
      if (el && event.target instanceof Node && !el.contains(event.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [open])

  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="user">
        <MobileMenuContext.Provider value={{ open, setOpen, gate, appearance }}>
          <div ref={containerRef} className="relative">
            {children}
          </div>
        </MobileMenuContext.Provider>
      </MotionConfig>
    </LazyMotion>
  )
}

function RoughNavItem({
  href,
  label,
  icon,
  isCurrent,
  exact,
  isHovered,
  instant,
  appearance,
  onHover,
  onLeave,
}: {
  href: FloatingNavLinkItem['href']
  label: string
  icon: NavIconKey
  isCurrent: boolean
  /** On this very page, not somewhere inside it. */
  exact: boolean
  isHovered: boolean
  instant: boolean
  appearance: string
  onHover: () => void
  onLeave: () => void
}) {
  const strokeTargetRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const el = strokeTargetRef.current
    if (!el) return
    const shouldShow = isCurrent || isHovered
    if (!shouldShow) return

    const styles = getComputedStyle(document.documentElement)
    const accentColor = styles.getPropertyValue('--accent').trim() || '#27429E'
    const hoverColor = styles.getPropertyValue('--lamp').trim() || '#B26B12'

    const annotation: RoughAnnotation = annotate(el, {
      type: isCurrent ? 'underline' : 'circle',
      color: isCurrent ? accentColor : hoverColor,
      strokeWidth: isCurrent ? 2.4 : 1.7,
      padding: isCurrent ? [1, 2] : [4, 9],
      iterations: isCurrent ? 2 : 1,
      animate: !instant,
      animationDuration: instant ? 0 : 340,
    })
    annotation.show()

    return () => {
      annotation.remove()
    }
  }, [isCurrent, isHovered, instant, appearance])

  return (
    <Link
      href={href}
      aria-current={isCurrent ? (exact ? 'page' : 'true') : undefined}
      onMouseEnter={onHover}
      onFocus={onHover}
      onMouseLeave={onLeave}
      onBlur={onLeave}
      className={`group/nav relative z-10 inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-[0.9375rem] whitespace-nowrap text-ink transition-colors duration-150 hover:text-accent ${
        isCurrent ? 'font-semibold' : 'font-medium'
      }`}
    >
      <span ref={strokeTargetRef} className="inline-flex items-center gap-1.5 py-0.5">
        <NavLinkIcon
          icon={icon}
          className={`size-4 shrink-0 transition-transform duration-200 group-hover/nav:-rotate-6 ${
            isCurrent ? 'text-accent' : 'text-ink/80 group-hover/nav:text-accent'
          }`}
        />
        <span>{label}</span>
      </span>
    </Link>
  )
}

/** A case study is still inside Work. */
function isWithin(path: string, href: string): boolean {
  return path === href || path.startsWith(`${href}/`)
}

interface FloatingDesktopNavProps {
  navLabel: string
  currentPath: string
  items: readonly FloatingNavLinkItem[]
}

/**
 * Hand-drawn desktop navigation links powered by `rough-notation` (`underline`
 * strokes for active routes, sketchy drawn `circle` animation when hovering
 * across items) + expressive studio icons.
 */
export function FloatingDesktopNav({ navLabel, currentPath, items }: FloatingDesktopNavProps) {
  const [hoveredHref, setHoveredHref] = useState<string | null>(null)
  const ctx = useContext(MobileMenuContext)
  const instant = (ctx?.gate ?? 'static') === 'static'
  const appearance = ctx?.appearance ?? 'day'

  return (
    <nav aria-label={navLabel} className="hidden items-center lg:flex">
      <ul className="relative flex list-none items-center gap-1 p-0">
        {items.map(({ href, label, icon }) => (
          <li key={href} className="relative">
            <RoughNavItem
              href={href}
              label={label}
              icon={icon}
              isCurrent={isWithin(currentPath, href)}
              exact={currentPath === href}
              isHovered={hoveredHref === href}
              instant={instant}
              appearance={appearance}
              onHover={() => setHoveredHref(href)}
              onLeave={() => setHoveredHref((prev) => (prev === href ? null : prev))}
            />
          </li>
        ))}
      </ul>
    </nav>
  )
}

export function FloatingMobileMenuButton({
  menuOpenLabel,
  menuCloseLabel,
}: {
  menuOpenLabel: string
  menuCloseLabel: string
}) {
  const ctx = useContext(MobileMenuContext)
  if (!ctx) return null
  const { open, setOpen } = ctx

  return (
    <button
      type="button"
      data-mobile-menu-toggle=""
      aria-expanded={open}
      aria-controls={open ? 'studio-mobile-nav' : undefined}
      aria-label={open ? menuCloseLabel : menuOpenLabel}
      title={open ? menuCloseLabel : menuOpenLabel}
      onClick={() => setOpen((prev) => !prev)}
      className="studio-nav-icon-btn inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full text-ink lg:hidden [html:not([data-js])_&]:hidden"
    >
      <svg
        aria-hidden="true"
        focusable="false"
        width="20"
        height="20"
        viewBox="0 0 22 22"
        fill="none"
        stroke="var(--ink)"
        strokeWidth="2.2"
        strokeLinecap="round"
      >
        {open ? (
          <>
            <line x1="5" y1="5" x2="17" y2="17" />
            <line x1="17" y1="5" x2="5" y2="17" />
          </>
        ) : (
          <>
            <line x1="4" y1="6.5" x2="18" y2="6.5" />
            <line x1="4" y1="11" x2="18" y2="11" />
            <line x1="4" y1="15.5" x2="14" y2="15.5" />
          </>
        )}
      </svg>
    </button>
  )
}

interface FloatingMobileDrawerProps {
  navLabel: string
  currentPath: string
  items: readonly FloatingNavLinkItem[]
  contactItem: FloatingNavLinkItem
}

/**
 * Mobile drawer (`< lg`) with exact 1:1 link & icon parity to Desktop (no extra
 * routes or duplicated ambient toggle).
 */
export function FloatingMobileDrawer({
  navLabel,
  currentPath,
  items,
  contactItem,
}: FloatingMobileDrawerProps) {
  const ctx = useContext(MobileMenuContext)
  if (!ctx) return null
  const { open, setOpen, gate } = ctx
  const instant = gate === 'static'

  return (
    <AnimatePresence>
      {open ? (
        <m.div
          id="studio-mobile-nav"
          initial={instant ? false : { opacity: 0, y: -8, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={instant ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
          transition={instant ? { duration: 0 } : { duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="studio-floating-drawer absolute inset-x-0 top-[calc(100%+0.5rem)] z-50 rounded-2xl border-2 border-ink-line bg-surface p-3.5 shadow-[4px_5px_0_color-mix(in_srgb,var(--ink-line)_22%,transparent)] lg:hidden"
        >
          <nav aria-label={navLabel}>
            <ul className="grid list-none grid-cols-2 gap-2 p-0">
              {items.map(({ href, label, icon }) => {
                const isCurrent = isWithin(currentPath, href)
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      aria-current={isCurrent ? (currentPath === href ? 'page' : 'true') : undefined}
                      onClick={() => setOpen(false)}
                      className={`flex min-h-11 items-center justify-center gap-2 rounded-xl border px-3 text-sm transition-colors ${
                        isCurrent
                          ? 'border-ink-line/45 bg-season-soft font-semibold text-ink'
                          : 'border-ink/10 bg-bg/50 font-medium text-ink hover:border-ink-line/35'
                      }`}
                    >
                      <NavLinkIcon
                        icon={icon}
                        className={`size-4 shrink-0 ${isCurrent ? 'text-accent' : 'text-ink/80'}`}
                      />
                      <span>{label}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </nav>

          <div className="mt-2.5 border-t border-ink/10 pt-2.5">
            <Link
              href={contactItem.href}
              aria-current={currentPath === contactItem.href ? 'page' : undefined}
              onClick={() => setOpen(false)}
              className="studio-nav-cta inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold"
            >
              <NavLinkIcon icon={contactItem.icon} className="size-4 shrink-0 rtl:-scale-x-100" />
              <span>{contactItem.label}</span>
            </Link>
          </div>
        </m.div>
      ) : null}
    </AnimatePresence>
  )
}
