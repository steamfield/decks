/** Counts of what agents and clients did. Sources by slide number in data-sources.md. */

/** Slide 13: diagrams an agent drew of one system, and how many folded into columns. */
export const DIAGRAMS = { drawn: 15, folded: 7 } as const;
/** Slide 14: the check's own message, in pixels, and how much larger the slide draws the gap. */
export const WIDTHS = { needs: 1022, has: 1020, drawnAt: 40 } as const;
/** Slide 17: calls for one research task on healthcare costs, March 2026. */
export const CALLS = { before: 72, after: 8 } as const;
/** Slide 22: California's net migration, 2024 ACS, rerun on the live service December 26, 2026. */
export const MIGRATION = { everyRow: 51_687, defaultView: -254_332 } as const;
/** Slide 24: one client of the query tool, August 28 to November 14, 2026. Never call it an agent. */
export const SILENT = { calls: 351, columns: 39, rows: 9 } as const;
/** Slide 26: one-off Playwright scripts found in old sessions, December 26, 2026. */
export const SCRIPTS = { written: 735, sessions: 202, columns: 49, rows: 15 } as const;
/** Slide 27: saved questions whose answers were worked out by hand, and the answer to one. */
export const SAVED = { questions: 20, austin311: 354_187 } as const;
