// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { useRef, type ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import CompanionTalk from '@/components/companion/CompanionTalk'
import { useCompanionTalk } from '@/components/companion/useCompanionTalk'
import WallTitle from '@/components/studio/WallTitle'
import { composeMessage, messageHref } from '@/lib/ask/message'
import type { AskAnswer } from '@/lib/ask/types'
import {
  glideMs,
  homeSection,
  keepWish,
  livesOnHome,
  restingTop,
  sectionObject,
  showOnHome,
  subscribeShow,
  takeWish,
} from '@/lib/companion-show'
import { mapCompanionTour, suggestionsFor, WALK_STOPS } from '@/lib/companion-tour-defaults'
import { decideWindow } from '@/lib/contact/rate-limit'

import messages from '../../messages/en.json'

const askAdham = vi.hoisted(() => vi.fn())
vi.mock('@/lib/ask/action', () => ({ askAdham }))
vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

const tour = mapCompanionTour(undefined, 'en')
const ready = (more: Partial<AskAnswer> = {}): AskAnswer => ({ text: 'Usually 3–6 weeks', source: 'ready', ...more })

beforeEach(() => {
  askAdham.mockReset()
  Element.prototype.scrollTo = vi.fn() as never
  window.scrollTo = vi.fn() as never
  window.matchMedia = vi.fn(() => ({ matches: true })) as never
  window.sessionStorage.clear()
})
afterEach(() => {
  cleanup()
  document.body.innerHTML = ''
})

describe('the message he prepares', () => {
  const labels = { what: 'What I need:', when: 'When:', more: 'More:' }

  it('writes only what was answered', () => {
    expect(composeMessage({ what: 'A web app', when: ' ', more: '' }, labels, 'Hello Adham,')).toBe(
      'Hello Adham,\nWhat I need: A web app',
    )
  })

  it('opens the contact form with it, every sign intact', () => {
    const url = new URL(messageHref('A & B?\nWhen: 2 weeks'), 'http://x')
    expect(url.pathname).toBe('/contact')
    expect(url.searchParams.get('message')).toBe('A & B?\nWhen: 2 weeks')
    expect(composeMessage({ more: 'x'.repeat(900) }, labels, '').length).toBeLessThan(320)
  })
})

describe('the questions he offers', () => {
  const own = {
    ...tour,
    suggestions: [
      { page: 'all' as const, question: 'General?' },
      { page: 'services' as const, question: 'How long?' },
      { page: 'home' as const, question: 'Who?' },
    ],
  }
  it('starts with those of the page, then the general ones', () => {
    expect(suggestionsFor(own, '/services')).toEqual(['How long?', 'General?'])
    expect(suggestionsFor(own, '/')).toEqual(['Who?', 'General?'])
    expect(suggestionsFor(own, '/work/some-project')).toEqual(['General?'])
  })
  it('has some for every page before Adham writes his own', () => {
    for (const path of ['/', '/work', '/about', '/services', '/contact', '/resume', '/faq']) {
      expect(suggestionsFor(tour, path).length, path).toBeGreaterThan(1)
    }
  })
})

describe('going to a place', () => {
  it('knows which places are on Home', () => {
    expect(homeSection('project:this-site')).toBe('projects')
    expect(homeSection('skill:react')).toBe('skills')
    expect(homeSection('faq')).toBeNull()
    expect(livesOnHome('skill:react')).toBe(true)
    expect(livesOnHome('services')).toBe(false)
  })

  it('keeps a wish for Home once', () => {
    keepWish('skill:react')
    expect(takeWish()).toBe('skill:react')
    expect(takeWish()).toBeNull()
  })

  it('rests with the object in the middle, under the header when it is taller', () => {
    const tall = (offsetHeight: number) => ({ offsetTop: 3000, offsetHeight, offsetParent: null }) as unknown as HTMLElement
    expect(restingTop(tall(500), 900)).toBe(2800)
    expect(restingTop(tall(1400), 900)).toBe(2896)
  })

  it('never makes the way a long wait', () => {
    expect(glideMs(0)).toBeGreaterThanOrEqual(500)
    expect(glideMs(-20_000)).toBeLessThanOrEqual(2600)
  })

  it('tells the bookcase which book to open, and nobody else', async () => {
    document.body.innerHTML = '<div id="skills"></div>'
    const book = vi.fn()
    const project = vi.fn()
    const stop = [subscribeShow('skill', book), subscribeShow('project', project)]
    expect(await showOnHome('skill:react')).toBe(sectionObject('skills'))
    expect(book).toHaveBeenCalledWith('react')
    expect(project).not.toHaveBeenCalled()
    expect(await showOnHome('projects')).toBeNull()
    stop.forEach((off) => off())
  })
})

describe('the hourly limit has its own size for questions', () => {
  it('lets twenty through where the form lets six', () => {
    const now = Date.parse('2026-12-28T10:00:00Z')
    const rows = [{ window_start: '2026-12-28T09:55:00.000Z', count: 12 }]
    expect(decideWindow(rows, now).allowed).toBe(false)
    expect(decideWindow(rows, now, 20).allowed).toBe(true)
  })
})

describe('the section name on the wall', () => {
  it('is for the eye only: the heading itself is read', () => {
    render(<WallTitle station="shelf" title="Skills" line="Open a book" />)
    const wall = document.querySelector('[data-wall-title="shelf"]')!
    expect(wall.getAttribute('aria-hidden')).toBe('true')
    expect(wall.querySelector('h1,h2,h3')).toBeNull()
    expect(wall.textContent).toContain('Skills')
  })
})

function Panel(props: Partial<Parameters<typeof CompanionTalk>[0]>) {
  const talk = useCompanionTalk('en', () => {})
  const close = useRef<HTMLButtonElement>(null)
  return (
    <NextIntlClientProvider locale="en" messages={messages}>
      <CompanionTalk
        tour={tour}
        talk={talk}
        pathname="/services"
        dir="ltr"
        closeRef={close}
        branch={null}
        hint={null}
        resting={false}
        onBranch={vi.fn()}
        onBack={vi.fn()}
        onClose={vi.fn()}
        onHide={vi.fn()}
        onAsk={(question) => void talk.ask(question, '/services')}
        onShow={vi.fn()}
        onWalk={(stop) => talk.walkTo(stop === 'start' ? 'projects' : stop)}
        {...props}
      />
    </NextIntlClientProvider>
  )
}

describe('the panel', () => {
  const type = (words: string) => {
    fireEvent.change(document.querySelector('#companion-ask-input')!, { target: { value: words } })
    fireEvent.submit(document.querySelector('[data-companion-ask]')!)
  }

  it('answers a question, and offers the place', async () => {
    const onShow = vi.fn()
    const place = { id: 'services' as const, label: 'Show me the services', href: '/services' }
    askAdham.mockResolvedValue(ready({ place }))
    render(<Panel onShow={onShow} />)
    type('How long?')
    expect(screen.getByText(messages.companion.talk.thinking)).toBeTruthy()
    fireEvent.click(await screen.findByText('Show me the services'))
    expect(onShow).toHaveBeenCalledWith(place)
    expect(askAdham).toHaveBeenCalledWith({ question: 'How long?', locale: 'en', page: '/services' })
    expect(screen.queryByText(messages.companion.talk.auto)).toBeNull()
  })

  it('says so under an answer the model wrote', async () => {
    askAdham.mockResolvedValue(ready({ source: 'auto' }))
    render(<Panel />)
    type('Something else?')
    expect(await screen.findByText(messages.companion.talk.auto)).toBeTruthy()
  })

  it('hands over with the question written, and does not lose it when the site does not answer', async () => {
    askAdham.mockRejectedValue(new Error('offline'))
    render(<Panel />)
    type('Are you there?')
    const link = await screen.findByText(messages.companion.talk.sendForm)
    expect(new URL((link as HTMLAnchorElement).href).searchParams.get('message')).toBe('Are you there?')
  })

  it('does not think for ever when the connection hangs', async () => {
    vi.useFakeTimers()
    try {
      askAdham.mockReturnValue(new Promise(() => {}))
      const { result } = renderHook(() => useCompanionTalk('en', vi.fn()))
      act(() => void result.current.ask('How long?', '/services'))
      expect(result.current.busy).toBe(true)
      await act(async () => void (await vi.advanceTimersByTimeAsync(25_000)))
      expect(result.current.turns[0].answer).toBe('failed')
      expect(result.current.busy).toBe(false)
    } finally {
      vi.useRealTimers()
    }
  })

  it('does not send an empty question or a second one while he thinks', () => {
    askAdham.mockReturnValue(new Promise(() => {}))
    render(<Panel />)
    type('   ')
    expect(askAdham).not.toHaveBeenCalled()
    type('One?')
    type('Two?')
    expect(askAdham).toHaveBeenCalledTimes(1)
  })

  it('leads through the three questions to a finished message', () => {
    render(<Panel branch={tour.branches.client} />)
    fireEvent.click(document.querySelector('[data-ask-message]')!)
    fireEvent.click(screen.getByText(messages.companion.message.what.b))
    fireEvent.click(screen.getByText(messages.companion.message.when.a))
    fireEvent.submit(document.querySelector('[data-message-step="more"]')!)
    const letter = document.querySelector('[data-message-ready] blockquote')!.textContent!
    expect(letter).toContain(messages.companion.message.what.b)
    expect(letter).not.toContain(messages.companion.message.more.label)
  })

  it('walks stop by stop and ends', () => {
    render(<Panel branch={tour.branches.browsing} />)
    fireEvent.click(document.querySelector('[data-ask-walk]')!)
    for (const stop of WALK_STOPS) {
      expect(document.querySelector(`[data-walk-stop="${stop}"]`), stop).toBeTruthy()
      expect(screen.getByText(tour.walk[stop])).toBeTruthy()
      fireEvent.click(document.querySelector('[data-walk-next]')!)
    }
    expect(document.querySelector('[data-walk-stop]')).toBeNull()
  })
})

describe('the talk itself', () => {
  it('starts the message or the gesture the answer asks for, and forgets on request', async () => {
    const gesture = vi.fn()
    askAdham.mockResolvedValue(ready({ start: 'message', gesture: 'thanks' }))
    const { result } = renderHook(() => useCompanionTalk('ar', gesture))
    await act(async () => void (await result.current.ask('عايز اكتبلك', '/')))
    await waitFor(() => expect(result.current.mode).toBe('message'))
    expect(gesture.mock.calls.map(([what]) => what)).toEqual(['listen', 'thanks'])
    act(() => result.current.clear())
    expect(result.current.turns).toEqual([])
    expect(result.current.mode).toBe('talk')
  })
})
