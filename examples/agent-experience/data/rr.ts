/**
 * What rr printed, and what Riley asked for. Quotes have their spelling and punctuation cleaned
 * up; the originals and their commits are in data-sources.md, slides 2 to 4, 10 to 12.
 */
export const PROGRESS = { cells: 30, started: 11, later: 27 } as const;

/** Riley's prompt of January 13, 2026, rr 5a32fa2. */
export const JANUARY = {
  quote: "This shouldn’t affect the main human flows.",
  flag: "--machine",
} as const;
/** Riley's prompt of May 10, 2026, rr 5d39f67 (0.21.0). */
export const MAY = {
  quote: "The human-readable outputs should be opt in via flag, not the other way around.",
  flag: "--pretty",
} as const;

/** The result line in rr's docs, shortened to its first three fields. */
export const RESULT = '{"type":"result","status":"success","exit_code":0}';
/** What rr said about a run's failures until 0.22.2, June 24, 2026: the first of its three counts. */
export const FAILED_COUNT = '"failed":2';
/** One failure as rr's docs show it today. */
export const FAILURE = [
  ["name", "test_login"],
  ["file", "tests/test_auth.py:42"],
  ["message", "AssertionError: ..."],
] as const;

/** A run of this repository's gate on December 24, 2026. */
export const RUN = {
  passed: 5041,
  failed: [
    "nothing in guide-demos leaves the slide or is cut off in planes",
    "nothing in guide-demos leaves the slide or is cut off in spot",
  ],
  logLines: 4387,
} as const;
/** Every test of that run in one grid: 123 x 41 is exactly 5,043. */
export const RUN_GRID = { columns: 123, rows: 41 } as const;
