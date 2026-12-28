/**
 * T068 (US5): the pre-paint appearance script (research.md §6, FR-023).
 *
 * Rendered as the first inline <script> in <head> (see the [locale] layout),
 * so it runs before the first paint and the page never flashes the wrong
 * appearance. It must never throw: storage access sits inside a nested
 * try/catch (blocked storage falls back to the OS setting silently).
 *
 * Keep in sync with src/lib/appearance.ts — same storage key and values
 * (data-model.md §3 VisitorPreferences) and the same attribute names
 * (contracts/appearance-events.md). The design prototype
 * (docs/design/theme-preview.html) uses `theme`/`data-theme`; the contract
 * names win — do not copy them.
 *
 * It also marks Save-Data visitors (`data-save-data`) before the first paint,
 * so CSS-only story motion (the Home hero's intro) can stay still for them,
 * like the JS runtimes do through resolveStoryGate.
 *
 * `data-late` lets the lower stations of Home be laid out after the page has
 * opened (src/lib/lay-out-late.ts). Only on a fresh visit to the top of a page:
 * a reload, a way back or a `#place` needs every height at once to land right.
 * So does a jump inside the page: pressing a `#place` link or End lays out the
 * rest first. It listens here because the page's own code may not have come yet.
 */
export const appearanceScript = `(function () {
  try {
    var saved = null;
    try { saved = localStorage.getItem('appearance'); } catch (e) {}
    var night = saved === 'night' ||
      (saved !== 'day' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    var root = document.documentElement;
    root.dataset.js = '1';
    root.dataset.appearance = night ? 'night' : 'day';
    root.style.colorScheme = night ? 'dark' : 'light';
    try {
      var connection = navigator.connection;
      if (connection && connection.saveData) root.dataset.saveData = '1';
    } catch (e) {}
    try {
      if (!location.hash && performance.getEntriesByType('navigation')[0].type === 'navigate') {
        root.dataset.late = '';
        var jump = function (event) {
          if (event.key === 'End' || (event.type === 'click' && event.target.closest('a[href*="#"]'))) delete root.dataset.late;
        };
        addEventListener('click', jump, true);
        addEventListener('keydown', jump, true);
      }
    } catch (e) {}
  } catch (e) {}
})();`
