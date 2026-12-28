/** The three short questions before a message (specs/014-companion-guide US4). */
export const MESSAGE_STEPS = ['what', 'when', 'more'] as const
export type MessageStep = (typeof MESSAGE_STEPS)[number]
export type MessageAnswers = Partial<Record<MessageStep, string>>

/** Room for the contact form's limit and a link that every phone opens. */
const MAX_PART = 300

/** The message as the visitor would write it; an unanswered question leaves no trace. */
export function composeMessage(answers: MessageAnswers, labels: Record<MessageStep, string>, opening: string): string {
  const lines = MESSAGE_STEPS.flatMap((step) => {
    const said = answers[step]?.trim().slice(0, MAX_PART)
    return said ? [`${labels[step]} ${said}`] : []
  })
  return [opening, ...lines].join('\n')
}

export const messageHref = (message: string) =>
  `/contact?${new URLSearchParams({ intent: 'freelance_project', message })}`
