import { getCloudflareContext } from '@opennextjs/cloudflare'

/**
 * The one call to Workers AI (specs/014-companion-guide FR-003). The free
 * allocation is 10,000 neurons a day; past it, or with no way to the model,
 * this answers null and the question is handed over to Adham.
 *
 * Only the deployed Worker uses the binding. Elsewhere the model is off unless
 * WORKERS_AI_ACCOUNT and WORKERS_AI_TOKEN are given: asking wrangler for its
 * remote bindings on a laptop would also open the live database.
 */
const MODEL = '@cf/google/gemma-4-26b-a4b-it'
const PATIENCE_MS = 9_000

type Runner = { run: (model: string, input: Record<string, unknown>) => Promise<unknown> }

async function findRunner(signal: AbortSignal): Promise<Runner | null> {
  if (globalThis.navigator?.userAgent === 'Cloudflare-Workers') {
    const { env } = await getCloudflareContext({ async: true })
    return (env as unknown as { AI?: Runner }).AI ?? null
  }
  const { WORKERS_AI_ACCOUNT: account, WORKERS_AI_TOKEN: token } = process.env
  if (!account || !token) return null
  return {
    run: async (model, input) => {
      const reply = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/${model}`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify(input),
        signal,
      })
      if (!reply.ok) throw new Error(`Workers AI answered ${reply.status}`)
      return ((await reply.json()) as { result?: unknown }).result
    },
  }
}

function readText(result: unknown): string | null {
  if (!result || typeof result !== 'object') return null
  const { response, choices } = result as {
    response?: unknown
    choices?: Array<{ message?: { content?: unknown } }>
  }
  if (typeof response === 'string') return response
  if (response && typeof response === 'object') return JSON.stringify(response)
  const content = choices?.[0]?.message?.content
  return typeof content === 'string' ? content : null
}

export async function askModel(rules: string, question: string): Promise<string | null> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const ai = await findRunner(AbortSignal.timeout(PATIENCE_MS))
    if (!ai) return null
    const reply = ai.run(MODEL, {
      messages: [
        { role: 'system', content: rules },
        { role: 'user', content: question },
      ],
      max_completion_tokens: 320,
      temperature: 0.3,
      chat_template_kwargs: { enable_thinking: false },
      response_format: { type: 'json_object' },
    })
    const late = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), PATIENCE_MS)
    })
    // A call that loses the race may still fail later: that is not news.
    reply.catch(() => {})
    return readText(await Promise.race([reply, late]))
  } catch (error) {
    console.error('companion: the model did not answer:', error instanceof Error ? error.message : error)
    return null
  } finally {
    clearTimeout(timer)
  }
}
