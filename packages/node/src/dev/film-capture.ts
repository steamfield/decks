/** Screenshots one step at chosen times. */
import type { Page } from "playwright-core";
import { DeckError } from "./errors";
import { playStep, type Step } from "./play-step";

/** The two passes of one step measured different spans, so no sheet can be labelled. */
export class FilmMismatchError extends DeckError {
  constructor(
    readonly position: string,
    readonly first: number,
    readonly second: number,
  ) {
    super(
      `${position} measured ${first} ms in the first pass and ${second} ms in the second pass.`,
    );
    this.name = "FilmMismatchError";
  }
}

/**
 * Streams a PNG for each of `times`, which ends at the span an earlier pass measured, and returns
 * the span of this pass. Without `times` it only measures.
 * @throws {DeckError} If navigation fails, motion times out or the passes disagree.
 */
export async function* captureFrames(page: Page, step: Step, times: readonly number[] = []) {
  const last = times.at(-1);
  // The last frame is the settled deck, not the tick its time falls on.
  const moments = playStep(page, step, times.slice(0, -1));
  let index = 0;
  let oldSlide: Buffer | undefined;
  let moment = await moments.next();
  for (; !moment.done; moment = await moments.next()) {
    const { phase, time, transition } = moment.value;
    if (phase === "before") {
      if (last) oldSlide = await page.screenshot();
      continue;
    }
    if (time === 0 && transition && oldSlide) {
      yield oldSlide;
      index++;
    }
    for (; times[index] === time && time !== last; index++) yield await page.screenshot();
  }
  const span = moment.value;
  if (index < times.length) {
    const settled = await page.screenshot();
    for (; index < times.length; index++) yield settled;
  }
  if (last !== undefined && span !== last)
    throw new FilmMismatchError(`slide ${step.to.slide} click ${step.to.click}`, last, span);
  return span;
}

/**
 * Measures a step or collects the bounded set of frames for a sheet.
 * @throws {DeckError} If the step cannot be filmed consistently.
 */
export async function captureStep(page: Page, step: Step, times?: readonly number[]) {
  const source = captureFrames(page, step, times);
  const frames: Buffer[] = [];
  for (;;) {
    const next = await source.next();
    if (next.done) return { span: next.value, frames };
    frames.push(next.value);
  }
}
