'use client'

import { useCallback, useRef, useState } from 'react'

import { askAdham } from '@/lib/ask/action'
import { MESSAGE_STEPS, type MessageAnswers, type MessageStep } from '@/lib/ask/message'
import type { AskAnswer, AskGesture } from '@/lib/ask/types'
import { WALK_STOPS, type WalkStop } from '@/lib/companion-tour-defaults'

export interface Turn {
  id: number
  question: string
  /** Null while he is thinking; `failed` when the question never arrived. */
  answer: AskAnswer | null | 'failed'
}

export type TalkMode = 'talk' | 'message' | 'walk'

/** How long he thinks at most: a lost connection must not leave him thinking for ever. */
const PATIENCE_MS = 25_000

/** How many questions and answers the panel keeps in sight. */
const KEEP_TURNS = 12

/**
 * What is said in the companion's panel (specs/014-companion-guide). It lives
 * in the dock, so closing the panel or changing the page loses nothing.
 */
export function useCompanionTalk(locale: string, gesture: (what: AskGesture | 'listen') => void) {
  const [mode, setMode] = useState<TalkMode>('talk')
  const [turns, setTurns] = useState<Turn[]>([])
  const [said, setSaid] = useState<MessageAnswers>({})
  const [step, setStep] = useState(0)
  const [stop, setStop] = useState<WalkStop | null>(null)
  const seq = useRef(0)
  const busy = turns.some((turn) => turn.answer === null)

  const startMessage = useCallback(() => {
    setSaid({})
    setStep(0)
    setMode('message')
  }, [])

  const ask = useCallback(
    async (question: string, page: string): Promise<AskAnswer | null> => {
      const words = question.trim()
      if (words === '') return null
      const id = (seq.current += 1)
      setMode('talk')
      setTurns((all) => [...all, { id, question: words, answer: null }].slice(-KEEP_TURNS))
      gesture('listen')
      let answer: Turn['answer'] = 'failed'
      let timer: number | undefined
      try {
        const late = new Promise<'failed'>((resolve) => {
          timer = window.setTimeout(() => resolve('failed'), PATIENCE_MS)
        })
        answer = await Promise.race([askAdham({ question: words, locale, page }), late])
      } catch {
        // Offline, or a new version went live under an open page: he says so.
      } finally {
        window.clearTimeout(timer)
      }
      setTurns((all) => all.map((turn) => (turn.id === id ? { ...turn, answer } : turn)))
      if (answer === null || answer === 'failed') return null
      gesture(answer.gesture ?? 'talk')
      if (answer.start === 'message') startMessage()
      return answer
    },
    [gesture, locale, startMessage],
  )

  return {
    mode,
    turns,
    busy,
    ask,
    said,
    step: MESSAGE_STEPS[step] as MessageStep | undefined,
    stepNumber: step + 1,
    startMessage,
    answerStep: (words: string) => {
      const at = MESSAGE_STEPS[step]
      if (at) setSaid((all) => ({ ...all, [at]: words }))
      setStep(step + 1)
    },
    stop,
    stopNumber: stop ? WALK_STOPS.indexOf(stop) + 1 : 0,
    walkTo: (next: WalkStop | null) => {
      setStop(next)
      setMode(next ? 'walk' : 'talk')
    },
    toTalk: () => {
      setMode('talk')
      setStop(null)
    },
    clear: () => {
      setMode('talk')
      setStop(null)
      setTurns([])
    },
  }
}

export type CompanionTalkState = ReturnType<typeof useCompanionTalk>
