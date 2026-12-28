import type { Payload } from 'payload'

/** Decision 4 (specs/014-companion-guide): how long an unanswered question is kept. */
export const QUESTION_RETENTION_DAYS = 90

/**
 * Deletes the questions that were last asked more than 90 days ago. There is no
 * cron: it runs with every question that has no ready answer, and with every
 * dashboard sign-in. A failure is logged and never reaches the caller.
 */
export async function forgetOldQuestions(payload: Payload): Promise<void> {
  const cutoff = new Date(Date.now() - QUESTION_RETENTION_DAYS * 24 * 60 * 60 * 1000)
  try {
    await payload.delete({
      collection: 'companion-questions',
      overrideAccess: true,
      where: { updatedAt: { less_than: cutoff.toISOString() } },
    })
  } catch (error) {
    console.error('companion: old questions were not deleted:', error instanceof Error ? error.message : error)
  }
}
