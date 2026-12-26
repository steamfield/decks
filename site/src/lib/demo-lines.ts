// Step-linked code: a demo fence's `lines="|1-3|4-6"` says which of its lines each step of the
// demo runs. One entry per step, separated by `|`; an entry is empty, or comma-separated lines and
// ranges, as in the framework's own code blocks. demo-figure.ts puts the steps on the rendered
// lines, and src/scripts/deck-demos.ts marks the lines of the step the live deck is on.
import type { HastElement } from "./hast";

/** The attribute a line carries: the 0-based steps that run it, separated by spaces. */
export const STEPS_ATTRIBUTE = "data-steps";

/** The line numbers of one entry: "1,3-5" is 1, 3, 4, 5. */
function entryLines(entry: string, value: string): number[] {
  if (entry.trim() === "") return [];
  return entry.split(",").flatMap((part) => {
    const match = part.trim().match(/^(\d+)(?:-(\d+))?$/);
    const first = Number(match?.[1]);
    const last = Number(match?.[2] ?? match?.[1]);
    if (!match || first < 1 || last < first)
      throw new Error(`lines="${value}": "${part.trim()}" is not a line or a range like 2-4`);
    return Array.from({ length: last - first + 1 }, (_, index) => first + index);
  });
}

/**
 * The lines each step runs, from a fence's info string, or null when it has no `lines`.
 *
 * @throws {Error} When an entry is not a list of lines and ranges; the message quotes the attribute.
 */
export function parseLines(meta: string | undefined): number[][] | null {
  const value = meta?.match(/(?:^|\s)lines="([^"]*)"/)?.[1];
  return value === undefined ? null : value.split("|").map((entry) => entryLines(entry, value));
}

/**
 * Puts the steps that run each line on its rendered element.
 *
 * @param fence - The fence's info string, for the error.
 * @throws {Error} When a step names a line past the end of the block.
 */
export function linkLines(rendered: HastElement[], steps: number[][], fence: string) {
  const past = steps.flat().find((line) => line > rendered.length);
  if (past !== undefined)
    throw new Error(
      `${fence}: line ${past} is past the end of a block of ${rendered.length} lines`,
    );
  for (const [index, line] of rendered.entries()) {
    const runs = steps.flatMap((lines, step) => (lines.includes(index + 1) ? [step] : []));
    if (runs.length > 0) line.properties[STEPS_ATTRIBUTE] = runs.join(" ");
  }
}

/**
 * Checks that a demo's `lines` has one entry for each step its deck was recorded at.
 *
 * @throws {Error} When the counts differ; the message names both.
 */
export function checkSteps(steps: number[][], recorded: number, demo: string) {
  if (steps.length !== recorded)
    throw new Error(
      `${demo}: lines has ${steps.length} entries, and the demo has ${recorded} steps`,
    );
}
