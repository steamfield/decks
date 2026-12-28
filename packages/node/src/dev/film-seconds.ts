/** Films a running scene on one continuous page clock, starting at its first picture or a key press. */
import { writeFile } from "node:fs/promises";
import type { Page, Request, Route } from "playwright-core";
import { launchBrowser, openBuiltPage, pageMessages, pageReport } from "./browser";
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
      const { frames, captions, empty, left, crash, report } = await captureScene(
        (prepare) => openBuiltPage(browser, built, "./", startOf(step), viewport, prepare),
        pixels,
        dir,
        step,
        times,
        progress,
      );
      progress.pass = "sheet";
      progress.page = await browser.newPage({ viewport });
      await writeFile(out, await answered(contactSheet(progress.page, frames, captions)));
      if (crash)
        throw new DeckError(
          `${crash.message.replace(/\.$/, "")}. That was by ${crash.time} ms. Sheet: ${out}.`,
        );
      if (left !== undefined)
        throw new DeckError(
          `Slide ${slide}: the canvas left the slide by ${left} ms. Sheet: ${out}.${report}`,
        );
      if (empty.length)
        console.log(`note: slide ${slide}: the canvas draws nothing at ${empty.join(", ")}.`);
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

/** The scripts, fetches and models a page asks for. */
interface Requests {
  /** Undefined when none is on its way. */
  arrival(): Promise<void> | undefined;
  /** Moves page time, and keeps back what is asked for meanwhile until time stands still again. */
  runFor(ms: number): Promise<void>;
}

const LOADS = ["script", "fetch", "xhr"];

/** Tracks each request from its start, including scripts requested during navigation. */
async function watchRequests(page: Page, fail: (error: DeckError) => void): Promise<Requests> {
  const held: Route[] = [];
  let running = false;
  await page.route("**/*", async (route) => {
    if (running && LOADS.includes(route.request().resourceType())) held.push(route);
    else await route.continue();
  });
  const pending = new Map<Request, ReturnType<typeof setTimeout>>();
  let idle: Promise<void> | undefined;
  let resume: (() => void) | undefined;
  page.on("request", (request) => {
    if (!LOADS.includes(request.resourceType())) return;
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
  return {
    arrival: () => (pending.size ? idle : undefined),
    async runFor(ms) {
      running = true;
      await answered(page.clock.runFor(ms));
      running = false;
      await Promise.all(held.splice(0).map((route) => route.continue()));
    },
  };
}

/** Lets everything that comes in real time arrive, while page time stands still. */
async function caughtUp(page: Page, requests: Requests) {
  await answered(catchUp(page));
  for (let next = requests.arrival(); next; next = requests.arrival()) {
    await next;
    await answered(catchUp(page));
  }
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
) {
  let fail: (error: DeckError) => void;
  const failed = new Promise<never>((_, reject) => {
    fail = reject;
  });
  let requests: Requests;
  async function record() {
    const opened = await open(async (page) => {
      progress.page = page;
      // Let the request timer name a stalled script before navigation itself times out.
      page.setDefaultNavigationTimeout(0);
      requests = await watchRequests(page, fail);
      await watchScene(page);
      await installStepClock(page);
    });
    const { page, close } = opened;
    try {
      // An uncaught error can interrupt a pending request. Keep earlier console errors too.
      page.on("pageerror", (error) => fail(failure(dir, pageMessages(opened), error)));
      if (opened.uncaught.length) throw failure(dir, pageMessages(opened));
      const clock = await answered(stepClock(page, step.to.slide));
      try {
        await firstDrawing(opened, clock, pixels, dir, step, progress, requests);
        // Looked up anew for each frame, because the click may bring another kind of canvas.
        const result = await framesAt(page, clock, dir, step, times, progress, requests, () =>
          sceneState(page, pixels),
        );
        if (result.left === undefined && !result.crash && opened.errors.length)
          throw failure(dir, pageMessages(opened, true));
        return { ...result, report: pageReport(opened) };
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
  opened: Awaited<ReturnType<typeof openBuiltPage>>,
  clock: StepClock,
  pixels: PixelReader,
  dir: string,
  { from, to }: Step,
  progress: Progress,
  requests: Requests,
) {
  const { page } = opened;
  const { slide } = to;
  // The paused clock can start partway through a frame. Keep Date (gsap) and
  // performance (animation frames) on the same millisecond from the first tick.
  const offset = Math.round(await answered(page.evaluate<number>("performance.now()")));
  const end = offset + PATIENCE;
  for (;;) {
    await caughtUp(page, requests);
    await answered(clock.seek(progress.time));
    const scene = await sceneState(page, pixels);
    if (scene.crash) throw failure(dir, scene.crash + pageReport(opened));
    if (requests.arrival()) continue;
    if (scene.drawing === "picture") return;
    if (progress.time >= end) {
      if (scene.left)
        throw new DeckError(
          `Slide ${slide}: the canvas left the slide before it drew a picture.${pageReport(opened)}`,
        );
      if (!scene.kind && !scene.asked)
        throw new DeckError(
          `Slide ${slide} has no canvas${to.click ? ` at click ${from.click}, where this film starts` : ""}. Use film without --seconds to film its motion.${pageReport(opened)}`,
        );
      throw new DeckError(
        `Slide ${slide} drew nothing on its canvas in 10 s of loading. Look at it with decks shot ${dir} ${slide} --live.${pageReport(opened)}`,
      );
    }
    if (!progress.time && offset) {
      await answered(page.clock.setSystemTime(offset));
      progress.time = offset;
    }
    const ms = Math.min(FRAME - (progress.time % FRAME), end - progress.time);
    await requests.runFor(ms);
    progress.time += ms;
    progress.moved?.();
  }
}

async function advance(
  page: Page,
  clock: StepClock,
  progress: Progress,
  target: number,
  requests: Requests,
) {
  do {
    const ms = Math.min(CHUNK, target - progress.time);
    if (ms) await requests.runFor(ms);
    progress.time += ms;
    progress.moved?.();
    await caughtUp(page, requests);
    await answered(clock.seek(progress.time));
  } while (progress.time < target);
}

async function framesAt(
  page: Page,
  clock: StepClock,
  dir: string,
  step: Step,
  times: number[],
  progress: Progress,
  requests: Requests,
  look: () => ReturnType<typeof sceneState>,
) {
  const { slide, click } = step.to;
  if (click) {
    await advance(page, clock, progress, progress.time + BEFORE_CLICK, requests);
    const { crash } = await findScene(page);
    if (crash) throw failure(dir, crash);
    await answered(press(page, `slide ${slide} click ${click}`, step));
  }
  progress.pass = "capture";
  const start = progress.time;
  const frames: Buffer[] = [];
  const captions: string[] = [];
  const empty: string[] = [];
  let left: number | undefined;
  let crash: { message: string; time: number } | undefined;
  for (const time of times) {
    await advance(page, clock, progress, start + time, requests);
    frames.push(await answered(page.screenshot()));
    const scene = await look();
    const label = `${time} ms`;
    if (scene.crash) crash ??= { message: scene.crash, time };
    else if (scene.left) left ??= time;
    else if (scene.drawing === "nothing") empty.push(label);
    captions.push(scene.drawing === "nothing" ? `${label}: canvas draws nothing` : label);
  }
  return { frames, captions, empty, left, crash };
}
