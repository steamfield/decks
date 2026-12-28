/** Films a running scene on one continuous page clock, starting at its first picture or a key press. */
import { writeFile } from "node:fs/promises";
import type { Page, Request } from "playwright-core";
import { launchBrowser, openBuiltPage } from "./browser";
import { contactSheet } from "./contact-sheet";
import { DeckError } from "./errors";
import { type Progress, withDeadline } from "./film-deadline";
import { frameTimes } from "./film-plan";
import type { Settings } from "./film-step";
import { openPixelReader, type PixelReader } from "./pixels";
import { press, type Step, startOf } from "./play-step";
import { answered, findScene, watchScene } from "./scene";
import { PATIENCE, sceneState } from "./scene-state";
import { catchUp, installStepClock, type StepClock, stepClock } from "./step-clock";

const FRAME = 16;
const CHUNK = 250;
const BEFORE_CLICK = 2000;
const REQUEST_LIMIT = 30_000;

/**
 * Writes a contact sheet of evenly spaced frames from a live scene.
 * @throws {DeckError} When the scene fails to draw, the page stalls or the film cannot be written.
 */
export async function filmSeconds(
  { built, dir, viewport, count, seconds }: Omit<Settings, "video"> & { seconds: number },
  slide: number,
  click: number,
  out: string,
): Promise<void> {
  const browser = await launchBrowser();
  const progress: Progress = { pass: "loading", time: 0, busy: "none" };
  try {
    await withDeadline(out, progress, async () => {
      const pixels = await answered(openPixelReader(browser));
      const times = frameTimes(seconds * 1000, count);
      const step = { from: { slide, click: Math.max(0, click - 1) }, to: { slide, click } };
      const frames = await captureScene(
        (prepare) => openBuiltPage(browser, built, "./", startOf(step), viewport, prepare),
        pixels,
        dir,
        step,
        times,
        progress,
      );
      progress.pass = "sheet";
      progress.page = await browser.newPage({ viewport });
      const captions = times.map((time) => `${time} ms`);
      await writeFile(out, await answered(contactSheet(progress.page, frames, captions)));
    });
  } catch (cause) {
    if (cause instanceof DeckError) throw cause;
    const reason = cause instanceof Error ? cause.message : String(cause);
    throw new DeckError(
      `Cannot film ${out}: ${reason}. Check the slide and output path.`,
      undefined,
      undefined,
      { cause },
    );
  } finally {
    await browser.close();
  }
}

/** Tracks each request from its start, including scripts requested during navigation. */
function watchRequests(page: Page, fail: (error: DeckError) => void) {
  const pending = new Map<Request, ReturnType<typeof setTimeout>>();
  let idle: Promise<void> | undefined;
  let resume: (() => void) | undefined;
  page.on("request", (request) => {
    if (!["script", "fetch", "xhr"].includes(request.resourceType())) return;
    if (!pending.size)
      idle = new Promise<void>((resolve) => {
        resume = resolve;
      });
    pending.set(
      request,
      setTimeout(() => {
        fail(new DeckError(`Still loading ${request.url()} after ${REQUEST_LIMIT / 1000} s.`));
      }, REQUEST_LIMIT),
    );
  });
  const done = (request: Request) => {
    clearTimeout(pending.get(request));
    if (pending.delete(request) && !pending.size) resume?.();
  };
  page.on("requestfinished", done);
  page.on("requestfailed", done);
  page.once("close", () => {
    for (const timer of pending.values()) clearTimeout(timer);
    resume?.();
  });
  return () => (pending.size ? idle : undefined);
}

function failure(dir: string, message: string, cause?: Error) {
  return new DeckError(`Cannot film ${dir}: ${message}`, undefined, undefined, { cause });
}

/**
 * Opens the scene with time paused and returns the full-size frames in order.
 * @param times - Milliseconds since the first drawing or the press.
 * @throws {DeckError} When the page fails, stalls, or has no picture to film.
 */
export async function captureScene(
  open: (prepare: (page: Page) => Promise<void>) => ReturnType<typeof openBuiltPage>,
  pixels: PixelReader,
  dir: string,
  step: Step,
  times: number[],
  progress: Progress,
): Promise<Buffer[]> {
  let fail: (error: DeckError) => void;
  const failed = new Promise<never>((_, reject) => {
    fail = reject;
  });
  let loading: ReturnType<typeof watchRequests>;
  async function record() {
    const { page, close } = await open(async (page) => {
      progress.page = page;
      // Let the request timer name a stalled script before navigation itself times out.
      page.setDefaultNavigationTimeout(0);
      loading = watchRequests(page, fail);
      page.on("pageerror", (error) => fail(failure(dir, error.message, error)));
      page.on("console", (message) => {
        if (message.type() === "error") fail(failure(dir, message.text()));
      });
      await watchScene(page);
      await installStepClock(page);
    });
    try {
      const clock = await answered(stepClock(page, step.to.slide));
      try {
        await firstDrawing(page, clock, pixels, dir, step.to.slide, progress, loading);
        return await framesAt(page, clock, dir, step, times, progress);
      } finally {
        await clock.dispose();
      }
    } finally {
      await close();
    }
  }
  try {
    return await Promise.race([record(), failed]);
  } finally {
    // A request or page error can interrupt navigation or a wait for the model.
    if (!progress.page?.isClosed()) await progress.page?.close();
  }
}

async function firstDrawing(
  page: Page,
  clock: StepClock,
  pixels: PixelReader,
  dir: string,
  slide: number,
  progress: Progress,
  loading: () => Promise<void> | undefined,
) {
  // The paused clock can start partway through a frame. Keep Date (gsap) and
  // performance (animation frames) on the same millisecond from the first tick.
  const offset = Math.round(await answered(page.evaluate<number>("performance.now()")));
  const end = offset + PATIENCE;
  for (;;) {
    await answered(catchUp(page));
    const request = loading();
    if (request) {
      await request;
      continue;
    }
    await answered(clock.seek(progress.time));
    const scene = await sceneState(page, pixels);
    if (scene.crash) throw failure(dir, scene.crash);
    if (loading()) continue;
    if (scene.drawing === "picture") return;
    if (progress.time >= end) {
      if (!scene.kind && !scene.asked)
        throw new DeckError(
          `Slide ${slide} has no canvas. Use film without --seconds to film its motion.`,
        );
      throw new DeckError(
        `Slide ${slide} drew nothing on its canvas in 10 s of loading. Look at it with decks shot ${dir} ${slide} --live.`,
      );
    }
    if (!progress.time && offset) {
      await answered(page.clock.setSystemTime(offset));
      progress.time = offset;
    }
    const ms = Math.min(FRAME - (progress.time % FRAME), end - progress.time);
    await answered(page.clock.runFor(ms));
    progress.time += ms;
    progress.moved?.();
  }
}

async function advance(
  page: Page,
  clock: StepClock,
  progress: Progress,
  target: number,
  dir: string,
) {
  do {
    const ms = Math.min(CHUNK, target - progress.time);
    if (ms) await answered(page.clock.runFor(ms));
    progress.time += ms;
    progress.moved?.();
    await answered(catchUp(page));
    await answered(clock.seek(progress.time));
    const { crash } = await findScene(page);
    if (crash) throw failure(dir, crash);
  } while (progress.time < target);
}

async function framesAt(
  page: Page,
  clock: StepClock,
  dir: string,
  step: Step,
  times: number[],
  progress: Progress,
) {
  const { slide, click } = step.to;
  if (click) {
    await advance(page, clock, progress, progress.time + BEFORE_CLICK, dir);
    await answered(press(page, `slide ${slide} click ${click}`, step));
  }
  progress.pass = "capture";
  const start = progress.time;
  const frames: Buffer[] = [];
  for (const time of times) {
    await advance(page, clock, progress, start + time, dir);
    frames.push(await answered(page.screenshot()));
  }
  return frames;
}
