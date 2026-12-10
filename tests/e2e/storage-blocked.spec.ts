import { expect, test, type Page } from '@playwright/test'

import { appearanceEventListenerInitScript, waitForLampHydration } from './helpers/appearance'

// T077 (edge case): with cookies and localStorage blocked (every access
// throws — stricter than a privacy mode that returns empty values), the site
// still resolves a language, renders, and follows the OS appearance.
//
// Attribution: the blocking getters record `document.currentScript` at throw
// time, and the window "error" listener tags each uncaught storage error with
// the access that caused it (the throw is synchronous, so the pending access
// id cannot move before the error fires). Uncaught storage errors are allowed
// ONLY from Next.js dev-runtime scripts: the dev overlay chunk and the inline
// `#_R_` script that probes `document.cookie` for instant-navigation testing.
// Those ship in `next dev` only, never in a production build — and the `_R_`
// crash is what keeps `next dev` from hydrating at all under a hard cookie
// block, which is why the lamp-interaction test below blocks localStorage
// only (our code never touches document.cookie; grep-verified).
//
// Our own storage accesses are wrapped in try/catch (src/lib/appearance-script.ts,
// src/lib/appearance.ts) and degrade gracefully: the pre-paint script completes
// (data-appearance set from the OS) and the lamp keeps toggling.

test.use({ colorScheme: 'dark' })

declare global {
  interface Window {
    /** Throw-time record of every blocked storage access. */
    __storageAccesses: Array<{ id: number; origin: string }>
    /** Uncaught errors, each tagged with the access id that caused it. */
    __uncaughtStorageErrors: Array<{ id: number; message: string }>
    /** The access currently throwing (set before the throw, read on error). */
    __pendingStorageAccess: number
  }
}

/** Next.js dev-runtime sources: dev overlay chunks and the inline cookie probe. */
const DEV_RUNTIME = /next-devtools|next-dist|turbopack|polyfill|inline:#?_R_:|inline:self\.__next/

async function blockStorage(page: Page, options: { cookies: boolean }): Promise<void> {
  await page.addInitScript((blockCookies) => {
    const w = window as unknown as Record<string, unknown>
    w.__storageAccesses = []
    w.__uncaughtStorageErrors = []
    w.__pendingStorageAccess = 0

    const describeScript = (): string => {
      // currentScript is HTMLOrSVGScriptElement; cast to the HTML shape we use.
      const script = document.currentScript as HTMLScriptElement | null
      if (!script) return 'async' // handler/effect code (no executing script)
      if (script.src) return `chunk:${script.src}`
      return `inline:#${script.id || 'no-id'}: ${(script.textContent ?? '').slice(0, 60)}`
    }

    const blocked = (): never => {
      const accesses = w.__storageAccesses as Array<{ id: number; origin: string }>
      const id = accesses.length + 1
      accesses.push({ id, origin: describeScript() })
      w.__pendingStorageAccess = id
      throw new DOMException('Storage is blocked', 'SecurityError')
    }

    window.addEventListener('error', (event) => {
      // Storage throws carry the id of the access that caused them; any other
      // uncaught error gets id -1 (unknown origin → never filtered out).
      const isStorage = event.message.includes('Storage is blocked')
      ;(w.__uncaughtStorageErrors as Array<{ id: number; message: string }>).push({
        id: isStorage ? ((w.__pendingStorageAccess as number) ?? 0) : -1,
        message: event.message,
      })
    })

    Object.defineProperty(window, 'localStorage', { configurable: true, get: blocked })
    if (blockCookies) {
      Object.defineProperty(document, 'cookie', { configurable: true, get: blocked, set: blocked })
    }
  }, options.cookies)
}

/** Uncaught storage errors that are NOT attributable to dev-only Next tooling. */
async function siteUncaughtStorageErrors(page: Page): Promise<string[]> {
  const { accesses, uncaught } = await page.evaluate(() => {
    const w = window as unknown as {
      __storageAccesses: Array<{ id: number; origin: string }>
      __uncaughtStorageErrors: Array<{ id: number; message: string }>
    }
    return { accesses: w.__storageAccesses, uncaught: w.__uncaughtStorageErrors }
  })
  const byId = new Map(accesses.map((access) => [access.id, access.origin]))
  return uncaught
    .map((error) => `${error.message} (origin: ${byId.get(error.id) ?? 'unknown'})`)
    .filter((line) => !DEV_RUNTIME.test(line))
}

test('`/` resolves a language and renders with cookies + localStorage blocked', async ({
  page,
}) => {
  await blockStorage(page, { cookies: true })

  const response = await page.goto('/')
  expect(response?.status()).toBe(200)
  // Language resolution never needed storage: the redirect happened server-side.
  await expect(page).toHaveURL(/\/(en|ar)$/)
  await expect(page.locator('main h1')).toBeVisible()

  // The appearance falls back to the OS setting (dark here) — data-model.md §3.
  // This also proves the pre-paint script completed past its (caught) access.
  await expect(page.locator('html')).toHaveAttribute('data-appearance', 'night')

  expect(await siteUncaughtStorageErrors(page)).toEqual([])
})

test('the lamp switch still works with localStorage blocked', async ({ page }) => {
  // Cookies stay available so `next dev`'s own `_R_` script survives and the
  // app can hydrate; our code paths only ever touch localStorage.
  await blockStorage(page, { cookies: false })
  await page.addInitScript(appearanceEventListenerInitScript)

  await page.goto('/en')
  await waitForLampHydration(page)

  // The OS is dark, so the lamp starts ON; pulling it turns the light off.
  const lamp = page.getByRole('button', { name: 'Lamp' })
  await expect(lamp).toHaveAttribute('aria-pressed', 'true')

  await lamp.click()
  // The choice applies for the visit even though it cannot be persisted.
  await expect(page.locator('html')).toHaveAttribute('data-appearance', 'day')
  await expect(lamp).toHaveAttribute('aria-pressed', 'false')

  expect(await siteUncaughtStorageErrors(page)).toEqual([])
})
