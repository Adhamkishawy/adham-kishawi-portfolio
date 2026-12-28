'use client'

import { ArrowRight, ArrowUp, ChevronLeft, EyeOff, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode, type Ref } from 'react'

import { Link } from '@/i18n/navigation'
import { composeMessage, MESSAGE_STEPS, messageHref } from '@/lib/ask/message'
import type { Place } from '@/lib/ask/types'
import {
  suggestionsFor,
  WALK_STOPS,
  type PublicCompanionTour,
  type PublicTourBranch,
  type TourBranchId,
  type WalkStop,
} from '@/lib/companion-tour-defaults'
import { MAX_FAQ_QUERY } from '@/lib/faq-search'

import type { CompanionTalkState, Turn } from './useCompanionTalk'

const BRANCH_ORDER: readonly TourBranchId[] = ['hiring', 'client', 'browsing']
/** Quick answers of the message's first two questions; the third is free. */
const QUICK = ['a', 'b', 'c', 'd'] as const

interface CompanionTalkProps {
  tour: PublicCompanionTour
  talk: CompanionTalkState
  pathname: string
  dir: 'ltr' | 'rtl'
  style?: CSSProperties
  closeRef: Ref<HTMLButtonElement>
  branch: PublicTourBranch | null
  /** A word about this page, or about the lamp at night. */
  hint: string | null
  /** The contact page's WhatsApp, when Adham has one. */
  resting: boolean
  onBranch: (id: TourBranchId) => void
  onBack: () => void
  onClose: () => void
  onHide: () => void
  onAsk: (question: string) => void
  onShow: (place: Place) => void
  onWalk: (stop: WalkStop | 'start' | null) => void
}

const ICON_BUTTON =
  'inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-muted transition-colors hover:bg-bg hover:text-ink'

/**
 * The companion's panel: a visitor asks, he answers as Adham and offers to
 * show the place (specs/014-companion-guide). Three views share it: the talk,
 * the message he prepares, and the walk through the studio, which shrinks to
 * a strip under the room so that nothing it shows is covered.
 */
export default function CompanionTalk(props: CompanionTalkProps) {
  const { talk, dir, style, closeRef, onClose, onHide, resting } = props
  const t = useTranslations('companion')
  const walking = talk.mode === 'walk' && talk.stop !== null

  return (
    <div
      id="companion-tour-dialog"
      role="dialog"
      aria-modal="false"
      aria-label={t('dialogLabel')}
      data-companion-dialog=""
      data-talk-mode={talk.mode}
      dir={dir}
      style={walking ? undefined : style}
      className={`companion-dialog pointer-events-auto ${walking ? 'companion-strip' : ''}`}
    >
      {walking ? (
        <Walk {...props} />
      ) : (
        <>
          <div className="companion-head">
            <span className="companion-name">{t('talk.name')}</span>
            <button type="button" data-companion-hide onClick={onHide} aria-label={t('hideCompanion')} className={ICON_BUTTON}>
              <EyeOff aria-hidden="true" className="size-4" />
            </button>
            <button ref={closeRef} type="button" data-companion-close onClick={onClose} aria-label={t('closeTour')} className={ICON_BUTTON}>
              <X aria-hidden="true" className="size-4" />
            </button>
          </div>
          {talk.mode === 'message' ? <Message {...props} /> : <Talk {...props} />}
          {resting ? <p className="companion-small">{t('restingNote')}</p> : null}
        </>
      )}
    </div>
  )
}

/** A line of paper to press: a question to ask, a way to go. */
function Slip({ children, ...rest }: { children: ReactNode; onClick: () => void } & Record<`data-${string}`, string>) {
  return (
    <button type="button" className="companion-slip" {...rest}>
      <span>{children}</span>
      <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-accent rtl:rotate-180" />
    </button>
  )
}

function Talk({ tour, talk, pathname, branch, hint, onBranch, onBack, onClose, onAsk, onShow, onWalk }: CompanionTalkProps) {
  const t = useTranslations('companion')
  const log = useRef<HTMLDivElement>(null)
  const [words, setWords] = useState('')
  const { turns, busy } = talk

  // The newest question stands at the top of the view, its answer under it.
  const last = turns[turns.length - 1]
  const settled = last?.answer !== null
  useEffect(() => {
    const box = log.current
    const newest = box?.querySelector<HTMLElement>('[data-ask-turn]:last-of-type')
    if (box && newest) box.scrollTo({ top: newest.offsetTop - box.offsetTop })
  }, [last?.id, settled])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (busy || words.trim() === '') return
    onAsk(words)
    setWords('')
  }
  const asked = new Set(turns.map(({ question }) => question))
  const offers = suggestionsFor(tour, pathname, 5).filter((question) => !asked.has(question))

  return (
    <>
      <div ref={log} className="companion-log" data-lenis-prevent="">
        {turns.length === 0 ? (
          <div aria-live="polite" data-companion-speech="">
            <p className="companion-say">{branch ? branch.reply : tour.greeting}</p>
            {!branch && hint && offers.length === 0 ? <p className="companion-hint">{hint}</p> : null}
          </div>
        ) : (
          <div role="log" aria-live="polite" data-companion-speech="">
            {turns.map((turn) => (
              <TurnView key={turn.id} turn={turn} onShow={onShow} onClose={onClose} onWalk={onWalk} />
            ))}
          </div>
        )}

        {turns.length === 0 && branch ? (
          <div className="companion-ways">
            {branch.id === 'client' ? (
              <Slip data-ask-message="" onClick={talk.startMessage}>
                {t('talk.writeMessage')}
              </Slip>
            ) : null}
            {branch.id === 'browsing' ? (
              <Slip data-ask-walk="" onClick={() => onWalk('start')}>
                {t('talk.walk')}
              </Slip>
            ) : null}
            <Link href={branch.primaryHref} onClick={onClose} className="companion-go">
              {branch.primaryLabel}
            </Link>
            <Link href={branch.secondaryHref} onClick={onClose} className="companion-go" data-quiet="">
              {branch.secondaryLabel}
            </Link>
            <button type="button" data-tour-back onClick={onBack} className="companion-back">
              <ChevronLeft aria-hidden="true" className="size-3.5 rtl:rotate-180" />
              {t('back')}
            </button>
          </div>
        ) : null}

        {turns.length === 0 && !branch ? (
          <div className="companion-ways">
            {BRANCH_ORDER.map((id) => (
              <Slip key={id} data-tour-branch={id} onClick={() => onBranch(id)}>
                {tour.branches[id].chipLabel}
              </Slip>
            ))}
          </div>
        ) : null}

        {!branch && !busy && offers.length > 0 ? (
          <div className="companion-offers" data-ask-offers="">
            <p className="companion-hint">{turns.length === 0 ? t('talk.orAsk') : t('talk.askMore')}</p>
            <ul>
              {offers.slice(0, 2).map((question) => (
                <li key={question}>
                  <button type="button" data-ask-offer="" onClick={() => onAsk(question)}>
                    {question}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {turns.length > 0 && !busy ? (
          <button
            type="button"
            data-tour-back
            onClick={() => {
              talk.clear()
              onBack()
            }}
            className="companion-back"
          >
            <ChevronLeft aria-hidden="true" className="size-3.5 rtl:rotate-180" />
            {t('back')}
          </button>
        ) : null}
      </div>

      <form onSubmit={submit} data-companion-ask="" className="companion-ask">
        <label htmlFor="companion-ask-input">{t('talk.label')}</label>
        <div>
          <input
            id="companion-ask-input"
            name="q"
            type="text"
            value={words}
            maxLength={MAX_FAQ_QUERY}
            onChange={(event) => setWords(event.target.value)}
            placeholder={t('askPlaceholder')}
            autoComplete="off"
            enterKeyHint="send"
          />
          <button type="submit" aria-label={t('askSubmit')} aria-disabled={busy || words.trim() === ''}>
            <ArrowUp aria-hidden="true" className="size-4" />
          </button>
        </div>
        <p className="companion-small">{t('talk.privacy')}</p>
      </form>
    </>
  )
}

function TurnView({ turn, onShow, onClose, onWalk }: { turn: Turn } & Pick<CompanionTalkProps, 'onShow' | 'onClose' | 'onWalk'>) {
  const t = useTranslations('companion')
  const { question, answer } = turn
  return (
    <div data-ask-turn="" className="companion-turn">
      <p className="companion-asked">
        <span className="sr-only">{t('talk.youAsked')} </span>
        {question}
      </p>
      {answer === null ? (
        <p className="companion-thinking">{t('talk.thinking')}</p>
      ) : answer === 'failed' ? (
        <>
          <p className="companion-say" data-ask-answer="failed">
            {t('ask.failed')}
          </p>
          <div className="companion-ways">
            <Link href={`/contact?${new URLSearchParams({ intent: 'other', message: question })}`} onClick={onClose} className="companion-go">
              {t('talk.sendForm')}
            </Link>
          </div>
        </>
      ) : (
        <>
          <p className="companion-say" data-ask-answer={answer.source}>
            {answer.text}
          </p>
          {answer.source === 'auto' ? <p className="companion-small">{t('talk.auto')}</p> : null}
          {answer.place || answer.contact || answer.start === 'walk' ? (
            <div className="companion-ways">
              {answer.start === 'walk' ? (
                <Slip data-ask-walk="" onClick={() => onWalk('start')}>
                  {t('talk.walk')}
                </Slip>
              ) : null}
              {answer.place && !(answer.contact && answer.place.id === 'contact') ? (
                <Slip data-ask-show={answer.place.id} onClick={() => onShow(answer.place!)}>
                  {answer.place.label}
                </Slip>
              ) : null}
              {answer.contact ? (
                <div className="companion-pair">
                  {answer.contact.whatsapp ? (
                    <a href={answer.contact.whatsapp} target="_blank" rel="noopener noreferrer" className="companion-go">
                      {t('talk.whatsapp')}
                    </a>
                  ) : null}
                  <Link href={answer.contact.href} onClick={onClose} className="companion-go" data-quiet={answer.contact.whatsapp ? '' : undefined}>
                    {t('talk.sendForm')}
                  </Link>
                </div>
              ) : null}
            </div>
          ) : null}
        </>
      )}
    </div>
  )
}

/** Three short questions, then the message, ready to send (US4). */
function Message({ talk, onClose }: CompanionTalkProps) {
  const t = useTranslations('companion')
  const [words, setWords] = useState('')
  const field = useRef<HTMLInputElement>(null)
  const ready = useRef<HTMLParagraphElement>(null)
  const { step, said } = talk

  useEffect(() => {
    if (step) field.current?.focus({ preventScroll: true })
    else ready.current?.focus({ preventScroll: true })
  }, [step])

  const next = (answer: string) => {
    talk.answerStep(answer)
    setWords('')
  }

  if (!step) {
    const message = composeMessage(
      said,
      { what: t('message.what.label'), when: t('message.when.label'), more: t('message.more.label') },
      t('message.opening'),
    )
    return (
      <div className="companion-log" data-message-ready="">
        <p ref={ready} tabIndex={-1} className="companion-say outline-none">
          {t('message.ready')}
        </p>
        <blockquote className="companion-letter">{message}</blockquote>
        <div className="companion-ways">
          <Link href={messageHref(message)} onClick={onClose} className="companion-go">
            {t('message.send')}
          </Link>
          <button type="button" onClick={talk.startMessage} className="companion-back">
            {t('message.again')}
          </button>
        </div>
      </div>
    )
  }

  return (
    <form
      className="companion-log"
      data-message-step={step}
      onSubmit={(event) => {
        event.preventDefault()
        next(words)
      }}
    >
      <p className="companion-hint">{t('message.count', { at: talk.stepNumber, all: MESSAGE_STEPS.length })}</p>
      <label htmlFor="companion-message-input" className="companion-say block">
        {t(`message.${step}.ask`)}
      </label>
      {step === 'more' ? null : (
        <div className="companion-quick">
          {QUICK.map((key) => (
            <button key={key} type="button" data-message-quick="" onClick={() => next(t(`message.${step}.${key}`))}>
              {t(`message.${step}.${key}`)}
            </button>
          ))}
        </div>
      )}
      <div className="companion-ask" data-bare="">
        <div>
          <input
            ref={field}
            id="companion-message-input"
            type="text"
            value={words}
            maxLength={300}
            onChange={(event) => setWords(event.target.value)}
            placeholder={t(`message.${step}.placeholder`)}
            autoComplete="off"
            enterKeyHint="next"
          />
          <button type="submit" aria-label={t('message.next')}>
            <ArrowRight aria-hidden="true" className="size-4 rtl:rotate-180" />
          </button>
        </div>
      </div>
      <button type="button" data-tour-back onClick={talk.toTalk} className="companion-back">
        <ChevronLeft aria-hidden="true" className="size-3.5 rtl:rotate-180" />
        {t('message.leave')}
      </button>
    </form>
  )
}

/** One stop of the walk: his line, how far, and two ways on (US5). */
function Walk({ tour, talk, onWalk }: CompanionTalkProps) {
  const t = useTranslations('companion')
  const next = useRef<HTMLButtonElement>(null)
  const { stop, stopNumber } = talk
  useEffect(() => next.current?.focus({ preventScroll: true }), [stop])
  if (!stop) return null
  const after = WALK_STOPS[stopNumber]
  return (
    <div className="companion-walk" data-walk-stop={stop}>
      <p aria-live="polite" className="companion-say">
        <span className="companion-hint">{t('message.count', { at: stopNumber, all: WALK_STOPS.length })}</span>
        {tour.walk[stop]}
      </p>
      <div>
        <button ref={next} type="button" data-walk-next="" onClick={() => onWalk(after ?? null)} className="companion-go">
          {after ? t('talk.walkNext') : t('talk.walkDone')}
        </button>
        {after ? (
          <button type="button" data-walk-end="" onClick={() => onWalk(null)} className="companion-back">
            {t('talk.walkStop')}
          </button>
        ) : null}
      </div>
    </div>
  )
}
