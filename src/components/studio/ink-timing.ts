/** Shared by InkFilters (the filters) and InkPointer (who starts them). Seconds. */

/** How long a word takes to dry, and the wait before the next one. */
export const INK_DRY = 2.1
export const INK_NEXT = 0.26
/** The opening title waits this long for its first word. */
export const INK_START = 0.15

/** Words with their own moment in one heading; the ones after share the last. */
export const HEAD_WORDS = 4
/** Headings that can dry at the same time. */
export const HEAD_SETS = 2
