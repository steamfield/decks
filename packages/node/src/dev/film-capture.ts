/** Screenshots one step at chosen times. */

import type { Browser, Page } from "playwright-core";
import { openBuiltDeck, type openBuiltPage } from "./browser";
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
export async function* captureFrames(
  page: Page,
  step: Step,
  times: readonly number[] = [],
  progress?: Progress,
) {
  const last = times.at(-1);
  // The last frame is the settled deck, not the tick its time falls on.
  const moments = playStep(page, step, times.slice(0, -1));
  let index = 0;
  let oldSlide: Buffer | undefined;
  let moment = await moments.next();
  for (; !moment.done; moment = await moments.next()) {
    const { phase, time, transition } = moment.value;
    if (progress) {
      progress.time = time;
      const busy = await page.evaluate<string[]>("window.__deck.busy()");
      if (busy.length) progress.busy = busy.join(", ");
      if (phase === "before" && last === 0) progress.before = await page.screenshot();
    }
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

/** Last known state for a deadline that cannot wait for a hung page. */
export interface Progress {
  pass: string;
  time: number;
  busy: string;
  page?: Page;
  before?: Buffer;
}

/** Run one pass, preferring the author's page error over a resulting timeout.
 * @throws {DeckError} If the slide fails to load or the step cannot be captured.
 */
export async function* filmPass(
  open: () => ReturnType<typeof openBuiltPage>,
  dir: string,
  step: Step,
  progress: Progress,
  times?: number[],
) {
  const capture = await open();
  const pageErrors = (cause?: unknown) => {
    const message = `Cannot film ${dir}: ${capture.errors.join("; ")}`;
    return new DeckError(message, undefined, undefined, { cause });
  };
  try {
    let span: number;
    try {
      span = yield* captureFrames(capture.page, step, times, progress);
    } catch (cause) {
      throw capture.errors.length ? pageErrors(cause) : cause;
    }
    if (capture.errors.length) throw pageErrors();
    return span;
  } finally {
    await capture.close();
  }
}

/**
 * Screenshots each `[name, hash]` step of the built deck with instant motion, beside `out` as
 * `<out stem>-<name>.png`, and returns the paths written.
 * @throws If Chromium cannot load or capture the fallback.
 */
export async function writeStills(
  browser: Browser,
  built: string,
  out: string,
  viewport: { width: number; height: number },
  progress: Progress,
  steps: [name: string, hash: string][],
): Promise<string[]> {
  const stem = out.replace(/\.[^./]+$/, "");
  const paths: string[] = [];
  for (const [name, hash] of steps) {
    const still = `${stem}-${name}.png`;
    const capture = await openBuiltDeck(browser, built, "./", `?motion=instant${hash}`, viewport);
    try {
      progress.page = capture.page;
      await capture.page.screenshot({ path: still, type: "png" });
    } finally {
      await capture.close();
    }
    paths.push(still);
  }
  return paths;
}

/** Bound both passes together, even if the page stops responding to clock commands.
 * @throws {DeckError} When the step exceeds 60 seconds. Capture errors propagate.
 */
export async function withDeadline(
  path: string,
  progress: Progress,
  record: () => Promise<{ span: number; state: string }>,
) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(
        new DeckError(
          `${path} exceeded 60 s in ${progress.pass} at ${progress.time} ms. Last busy probe: ${progress.busy}. Check the slide and retry.`,
        ),
      );
      void progress.page?.close();
    }, 60000);
  });
  try {
    return await Promise.race([record(), timeout]);
  } finally {
    clearTimeout(timer);
  }
}
