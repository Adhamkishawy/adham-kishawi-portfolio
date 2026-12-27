'use client'

import { X } from 'lucide-react'
import { useEffect, useRef, type CSSProperties } from 'react'

import { Link } from '@/i18n/navigation'
import type { ShelfProject, Volume } from '@/lib/bookcase'
import { SPINE_PALETTE } from '@/lib/bookshelf'
import { buildWorkHref } from '@/lib/work-filters'

import type { BookcaseTexts } from './bookcase-texts'
import SkillDemo from './SkillDemo'

interface OpenBookProps {
  volume: Volume
  /** Where the spine stands on screen: the book flies out from there. */
  from: DOMRect
  projects: ShelfProject[]
  locale: 'en' | 'ar'
  texts: BookcaseTexts
  onClose: () => void
}

/**
 * A book taken off the shelf, open in front of the visitor. A native modal
 * `<dialog>`: Escape, the close button and a click beside the book put it
 * back, and focus returns to its spine.
 *
 * It flies from its place, the cover turns (to the left in English, to the
 * right in Arabic, as real books do), then the paper on the page stands up.
 * Reduced motion shows it open at once.
 */
export default function OpenBook({ volume, from, projects, locale, texts, onClose }: OpenBookProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const { cloth, ink } = SPINE_PALETTE[volume.spineColor]
  const turn = locale === 'ar' ? 1 : -1

  useEffect(() => {
    const node = dialog.current
    if (!node) return
    if (!node.open) node.showModal()
    document.documentElement.dataset.bookOpen = ''
    const animations: Animation[] = []
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const book = node.querySelector<HTMLElement>('.bk')
      const leaf = node.querySelector<HTMLElement>('.bk-leaf')
      if (book && leaf) {
        const to = book.getBoundingClientRect()
        const dx = from.left + from.width / 2 - (to.left + to.width / 2)
        const dy = from.top + from.height / 2 - (to.top + to.height / 2)
        const spread = getComputedStyle(leaf).position !== 'static'
        const closed = spread ? `translate3d(${turn * 25}%, 0, 0)` : 'none'
        animations.push(
          book.animate(
            [
              {
                transform: `translate3d(${dx}px, ${dy}px, 0) scale(${Math.max(0.2, from.height / to.height)}) rotateY(${turn * -64}deg)`,
                opacity: 0.2,
                easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              },
              { transform: closed, opacity: 1, offset: 0.5, easing: 'cubic-bezier(0.45, 0, 0.2, 1)' },
              { transform: 'none', opacity: 1 },
            ],
            { duration: 1150, fill: 'backwards' },
          ),
        )
        if (spread) {
          animations.push(
            leaf.animate([{ transform: `rotateY(${turn * -180}deg)` }, { transform: 'rotateY(0deg)' }], {
              duration: 640,
              delay: 510,
              easing: 'cubic-bezier(0.45, 0, 0.2, 1)',
              fill: 'backwards',
            }),
          )
          // Closed, the cloth is one board wide; the other half comes with the turning cover.
          const half = turn === -1 ? 'inset(-6rem -6rem -6rem 50%)' : 'inset(-6rem 50% -6rem -6rem)'
          const cover = node.querySelector<HTMLElement>('.bk-cloth')
          if (cover) {
            animations.push(
              cover.animate([{ clipPath: half }, { clipPath: 'inset(-6rem -6rem -6rem -6rem)' }], {
                duration: 320,
                delay: 830,
                easing: 'cubic-bezier(0.2, 0.6, 0.2, 1)',
                fill: 'backwards',
              }),
            )
          }
        }
      }
    }
    return () => {
      for (const animation of animations) animation.cancel()
      delete document.documentElement.dataset.bookOpen
    }
  }, [from, turn])

  return (
    <dialog
      ref={dialog}
      className="open-book"
      aria-labelledby="open-book-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close()
      }}
      data-lenis-prevent=""
    >
      <div className="bk" style={{ '--cloth': cloth, '--spine-ink': ink } as CSSProperties}>
        <div aria-hidden="true" className="bk-cloth" />
        <div className="bk-leaf">
          <div className="bk-page bk-page-start">
            {volume.kind === 'skill' ? (
              <>
                <p className="bk-group">{volume.group}</p>
                <h2 id="open-book-title" className="bk-title">
                  <bdi>{volume.title}</bdi>
                </h2>
                {volume.projects.length > 0 ? (
                  <>
                    <p className="bk-lead">{texts.usedIn}</p>
                    <ul className="bk-projects">
                      {volume.projects.map((project) => (
                        <li key={project.slug}>
                          <Link href={`/work/${project.slug}`}>
                            <bdi>{project.title}</bdi>
                          </Link>
                          {project.year ? <span> {project.year}</span> : null}
                        </li>
                      ))}
                    </ul>
                    <Link href={buildWorkHref({ skill: volume.id })} className="bk-all">
                      {texts.allWork}
                    </Link>
                  </>
                ) : (
                  <p className="bk-lead">{texts.noWork}</p>
                )}
              </>
            ) : (
              <>
                {volume.favorite ? <p className="bk-group">{texts.favorite}</p> : null}
                <h2 id="open-book-title" className="bk-title">
                  {volume.title}
                </h2>
                <p className="bk-author">{volume.author}</p>
                {volume.year ? (
                  <p className="bk-lead">
                    {texts.published} <bdi>{volume.year}</bdi>
                  </p>
                ) : null}
              </>
            )}
          </div>
          <div aria-hidden="true" className="bk-cover">
            <span>{volume.title}</span>
          </div>
        </div>
        <div className="bk-page bk-page-end">
          {volume.kind === 'skill' && volume.demo ? (
            <SkillDemo id={volume.demo} texts={texts} projects={projects} />
          ) : volume.kind === 'book' ? (
            volume.alsoByAuthor.length > 0 ? (
              <div className="bk-also">
                <h3 className="demo-title">{texts.alsoByAuthor}</h3>
                <ul>
                  {volume.alsoByAuthor.map((title) => (
                    <li key={title}>{title}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="bk-plate">
                <p>{texts.fromShelf}</p>
              </div>
            )
          ) : (
            <div className="bk-plate">
              <p>{texts.noDemo}</p>
            </div>
          )}
        </div>
        <button type="button" className="bk-close" onClick={() => dialog.current?.close()}>
          <X aria-hidden="true" className="size-5" />
          <span className="sr-only">{texts.close}</span>
        </button>
      </div>
    </dialog>
  )
}
