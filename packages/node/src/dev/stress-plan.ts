/** Which clicks a stress run covers, and where their sheets go. */
import { join, resolve } from "node:path";
import { DeckError } from "./errors";

/** One click to stress and its sheet. */
export interface StressStep {
  readonly slide: number;
  readonly click: number;
  readonly sheet: string;
}

/**
 * Lists the steps in deck order: one click, every click of a slide, or the whole deck.
 * @param clicks - Last click of each slide in deck order.
 * @throws {DeckError} For conflicting options or a slide or click the deck doesn't have.
 */
export function stressPlan(
  clicks: readonly number[],
  slide: number | undefined,
  click: number | undefined,
  all: boolean,
  output: string | undefined,
): { out: string; batch: boolean; steps: StressStep[] } {
  if (all && slide !== undefined)
    throw new DeckError(`Cannot combine --all with slide ${slide}. Remove the slide or --all.`);
  if (!all && slide === undefined) throw new DeckError("Pass a slide number or --all.");
  if (slide !== undefined) {
    const last = clicks[slide - 1];
    if (last === undefined)
      throw new DeckError(`Unknown slide ${slide}. Use 1 through ${clicks.length}.`);
    if (click !== undefined && click > last)
      throw new DeckError(`Slide ${slide} has ${last} clicks, got ${click}.`);
  }
  const chosen = clicks.flatMap((last, i) => {
    if (slide !== undefined && slide !== i + 1) return [];
    const each = click === undefined ? Array.from({ length: last + 1 }, (_, n) => n) : [click];
    return each.map((n) => ({ slide: i + 1, click: n }));
  });
  const batch = all || chosen.length > 1;
  if (batch && output?.toLowerCase().endsWith(".png"))
    throw new DeckError(
      `Invalid --out "${output}". This writes a sheet for each click, so name a directory.`,
    );
  const out = resolve(output ?? (batch ? "stress" : "stress.png"));
  const sheetOf = (step: { slide: number; click: number }) =>
    batch ? join(out, `${String(step.slide).padStart(2, "0")}-${step.click}.png`) : out;
  return { out, batch, steps: chosen.map((step) => ({ ...step, sheet: sheetOf(step) })) };
}
