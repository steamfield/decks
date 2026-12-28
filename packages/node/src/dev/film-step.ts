/** Films one planned step: measures it, captures it, and writes its sheet or video. */
import { writeFile } from "node:fs/promises";
import type { Browser } from "playwright-core";
import { launchBrowser, openBuiltPage } from "./browser";
import { contactSheet } from "./contact-sheet";
import { DeckError } from "./errors";
import { FilmMismatchError, filmPass, writeStills } from "./film-capture";
import { type Progress, withDeadline } from "./film-deadline";
import { type Job, sampleTimes } from "./film-plan";
import { encodeVideo } from "./film-video";
import { startOf } from "./play-step";
import { installStepClock } from "./step-clock";

/** What every step of one run shares. */
export type Settings = {
  built: string;
  dir: string;
  viewport: { width: number; height: number };
  count: number;
  video: boolean;
};

/**
 * Writes `job` and returns its span and state.
 * @throws {DeckError} When the slide fails, the two passes disagree or the step stalls.
 */
export async function filmStep(settings: Settings, job: Job) {
  // Screenshots are most of the work, and one browser takes them one at a time.
  const browser = await launchBrowser();
  try {
    return await filmWith(browser, settings, job);
  } finally {
    await browser.close();
  }
}

async function filmWith(browser: Browser, settings: Settings, job: Job) {
  const { built, viewport, dir } = settings;
  const { step, path } = job;
  const progress: Progress = { pass: "measurement", time: 0, busy: "none" };
  const open = () =>
    openBuiltPage(browser, built, "./", startOf(step), viewport, async (page) => {
      progress.page = page;
      await installStepClock(page);
    });
  const pass = (times?: number[]) => {
    progress.pass = times ? "capture" : "measurement";
    progress.time = 0;
    return filmPass(open, dir, step, progress, times);
  };
  async function record() {
    try {
      return await writeFilm(browser, settings, job, pass, progress);
    } catch (cause) {
      if (!(cause instanceof FilmMismatchError)) throw cause;
      progress.pass = "fallback";
      const stills = await writeStills(browser, built, path, viewport, progress, [
        ["before", startOf(step)],
        ["after", startOf({ from: step.to, to: step.from })],
      ]);
      throw new DeckError(
        `unverified: ${cause.position} motion (passes measured ${cause.first} ms and ${cause.second} ms); stills written: ${stills.join(", ")}\n${cause.message}`,
        undefined,
        undefined,
        { cause },
      );
    }
  }
  return withDeadline(path, progress, record);
}

async function* videoFrames(source: AsyncIterable<Buffer>) {
  let last: Buffer | undefined;
  for await (const frame of source) {
    yield frame;
    last = frame;
  }
  if (last) for (let i = 0; i < 30; i++) yield last;
}

async function writeFilm(
  browser: Browser,
  { viewport, count, video }: Settings,
  job: Job,
  pass: (times?: number[]) => ReturnType<typeof filmPass>,
  progress: Progress,
) {
  const measurement = await pass().next();
  if (!measurement.done) throw new DeckError("Unexpected frame during measurement");
  const span = measurement.value;
  const times = sampleTimes(span, count, video);
  const frames: Buffer[] = [];
  let last: Buffer | undefined;
  async function* capture() {
    for await (const frame of pass(times)) {
      if (progress.before && !progress.before.equals(frame)) yield progress.before;
      last = frame;
      yield frame;
    }
  }
  if (video) await encodeVideo(videoFrames(capture()), job.path, 60);
  else {
    for await (const frame of capture()) frames.push(frame);
    if (!span && frames.length === 2) times.unshift(0);
    progress.pass = "sheet";
    const page = await browser.newPage({ viewport });
    progress.page = page;
    try {
      const captions = times.map((time) => `${time} ms`);
      await writeFile(job.path, await contactSheet(page, frames, captions, count));
    } finally {
      await page.close();
    }
  }
  if (!last) throw new DeckError(`No frames for ${job.path}. Check the slide and retry.`);
  if (job.settled) await writeFile(job.settled, last);
  return {
    span,
    state: span ? "filmed" : progress.before?.equals(last) ? "no motion" : "instant",
  };
}
