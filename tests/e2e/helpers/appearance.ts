/**
 * Init scripts + readers for the appearance (US5) e2e specs.
 *
 * The recorder must observe <html> from the very start of the document to
 * prove the inline head script (T068) sets `data-appearance` before the first
 * paint — so it is injected with `page.addInitScript` BEFORE `page.goto`.
 */
import type { Page } from '@playwright/test'

declare global {
  interface Window {
    /** Every value `data-appearance` took, in order (null until first set). */
    __appearanceHistory: Array<'day' | 'night' | null>
    /** The value at DOMContentLoaded (already past the pre-paint script). */
    __appearanceAtDomContentLoaded: 'day' | 'night' | null
    /** Whether the temporary light-shift class (T070) was ever applied. */
    __sawAppearanceTransition: boolean
    /** Every appearancechange detail, from document start. */
    __appearanceEvents: Array<{
      appearance: string
      previous: string | null
      source: string
      reducedMotion: boolean
    }>
  }
}

/** Records appearance + transition-class activity on <html> from document start. */
export const appearanceRecorderInitScript = `(() => {
  const w = window;
  w.__appearanceHistory = [];
  w.__appearanceAtDomContentLoaded = null;
  w.__sawAppearanceTransition = false;
  const record = () => {
    w.__appearanceHistory.push(document.documentElement.dataset.appearance ?? null);
  };
  const checkTransition = () => {
    if (document.documentElement.classList.contains('appearance-transition')) {
      w.__sawAppearanceTransition = true;
    }
  };
  const start = () => {
    if (!document.documentElement) return;
    docObserver.disconnect();
    record();
    checkTransition();
    const attrObserver = new MutationObserver(() => { record(); checkTransition(); });
    attrObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-appearance', 'class'] });
  };
  const docObserver = new MutationObserver(start);
  if (document.documentElement) start();
  else docObserver.observe(document, { childList: true });
  document.addEventListener('DOMContentLoaded', () => {
    w.__appearanceAtDomContentLoaded = document.documentElement.dataset.appearance ?? null;
  });
})();`

/**
 * Seeds data-model.md §3 `VisitorPreferences.appearance` (localStorage key
 * `appearance`) before any page script runs — used to scan both looks without
 * flashing or depending on toggle timing. localStorage access is wrapped in
 * try/catch so it also behaves on pages where storage may be unavailable.
 */
export function seedStoredAppearance(appearance: 'day' | 'night'): void {
  try {
    localStorage.setItem('appearance', appearance)
  } catch {
    // Blocked storage: the pre-paint script falls back to the OS setting.
  }
}

/** The first non-null value `data-appearance` ever took on this page load. */
export async function firstPaintedAppearance(page: Page) {
  return page.evaluate(() => window.__appearanceHistory.find((value) => value !== null) ?? null)
}

/** Records every `appearancechange` detail from document start. */
export const appearanceEventListenerInitScript = `(() => {
  window.__appearanceEvents = [];
  document.addEventListener('appearancechange', (event) => {
    window.__appearanceEvents.push(event.detail);
  });
})();`

/**
 * Waits until React has hydrated the lamp switch: LampSwitch's mount effect
 * fires the one-time `initial` appearancechange (contracts/appearance-events.md),
 * so this is the deterministic "interactions are live" signal — keyboard events
 * sent before hydration fire a native click that no React handler receives.
 */
export async function waitForLampHydration(page: Page): Promise<void> {
  await page.waitForFunction(() =>
    (window.__appearanceEvents ?? []).some((detail) => detail.source === 'initial'),
  )
}
