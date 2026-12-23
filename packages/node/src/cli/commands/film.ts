/** Films navigation steps as a sheet or video. */
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { defineCommand } from "citty";
import type { Browser } from "playwright-core";
import { launchBrowser, openBuiltPage } from "../../dev/browser";
import { contactSheet } from "../../dev/contact-sheet";
import { DeckError } from "../../dev/errors";
import {
  FilmMismatchError,
  filmPass,
  type Progress,
  withDeadline,
  writeStills,
} from "../../dev/film-capture";
import { filmPlan, sampleTimes } from "../../dev/film-plan";
import { encodeVideo } from "../../dev/film-video";
import { installStepClock, startOf } from "../../dev/play-step";
import { build } from "../../dev/server";
import { scanSlides } from "../../mdx/slides";
import { commandPositionals, wholeNumber } from "../command-args";
import { resolveDeck } from "../registry";

/** Candidate times for callers sampling a measured span. */
export { frameTimes } from "../../dev/film-plan";

/** Capture selected steps. @throws {DeckError} For invalid options or failed capture. */
export const film = defineCommand({
  meta: {
    name: "decks film",
    description: "Capture the motion of a click, slide or deck as a contact sheet or video",
  },
  args: {
    all: { type: "boolean", description: "Film every step" },
    back: { type: "boolean", description: "Reverse each step" },
    video: { type: "boolean", description: "Write a 60 fps H.264 video" },
    deck: { type: "positional", required: true, description: "Deck alias or directory" },
    slide: { type: "positional", required: false, description: "Slide to film, including arrival" },
    click: { type: "positional", description: "Film just this click", required: false },
    frames: { type: "string", description: "Frames on the sheet (2–24)" },
    out: { type: "string", description: "Output path or batch directory" },
    width: { type: "string", default: "1280", description: "Frame and sheet width" },
    height: { type: "string", default: "720", description: "Frame height" },
  },
  setup({ rawArgs }) {
    const frameOption = rawArgs.indexOf("--frames");
    const frameValue = rawArgs[frameOption + 1];
    if (frameOption >= 0 && frameValue && /^-\d/.test(frameValue)) throw invalidFrames(frameValue);
    const positionals = commandPositionals(rawArgs, {
      all: { type: "boolean" },
      back: { type: "boolean" },
      video: { type: "boolean" },
      frames: { type: "string" },
      out: { type: "string" },
      width: { type: "string" },
      height: { type: "string" },
    });
    if (positionals.length > 3)
      throw new DeckError(
        `Unexpected argument "${positionals[3]}". Pass a deck, slide and optional click.`,
      );
  },
  async run({ args }) {
    const { deck } = await resolveDeck(args.deck);
    const slides = await scanSlides(deck);
    const slide = args.slide === undefined ? undefined : wholeNumber(args.slide, "slide", 1);
    const click = args.click === undefined ? undefined : wholeNumber(args.click, "click", 0);
    const width = wholeNumber(args.width, "width", 1);
    const height = wholeNumber(args.height, "height", 1);
    if (args.video && args.frames !== undefined)
      throw new DeckError("Cannot combine --video and --frames. Remove --frames.");
    const frames = args.frames ?? "6";
    const count = Number(frames);
    if (!/^\d+$/.test(frames) || count < 2 || count > 24) throw invalidFrames(frames);
    const video = args.video ?? false;
    const { out, batch, jobs } = filmPlan(
      slides.map((s) => s.meta.clicks),
      slide,
      click,
      args.all ?? false,
      args.back ?? false,
      video,
      args.out,
    );
    await prepareOutput(batch ? out : dirname(out));
    const built = await mkdtemp(join(tmpdir(), "decks-film-"));
    try {
      await build(deck, { outDir: built, base: "./", ogImage: false });
      const browser = await launchBrowser();
      try {
        const run = (job: Job) =>
          filmOne(
            { browser, built, dir: deck.dir, viewport: { width, height }, count, video },
            job,
          );
        await runJobs(jobs, run, batch ? out : undefined);
        console.log(out);
      } finally {
        await browser.close();
      }
    } finally {
      await rm(built, { recursive: true, force: true });
    }
  },
});

async function prepareOutput(dir: string) {
  try {
    await mkdir(dir, { recursive: true });
  } catch (cause) {
    throw new DeckError(
      `Cannot create output directory "${dir}". Pass --out with a writable directory.`,
      undefined,
      undefined,
      { cause },
    );
  }
}

type Job = ReturnType<typeof filmPlan>["jobs"][number];
type Settings = {
  browser: Browser;
  built: string;
  dir: string;
  viewport: { width: number; height: number };
  count: number;
  video: boolean;
};

async function runJobs(
  jobs: Job[],
  run: (job: Job) => Promise<{ span: number; state: string }>,
  out?: string,
) {
  const entries: {
    step: Job["step"];
    span: number | null;
    state: string;
    wallMs: number;
    error?: string;
  }[] = [];
  const failures: string[] = [];
  const queue = jobs.entries();
  async function worker() {
    for (const [index, job] of queue) {
      const start = performance.now();
      const { step } = job;
      try {
        entries[index] = {
          step,
          ...(await run(job)),
          wallMs: Math.round(performance.now() - start),
        };
      } catch (cause) {
        const reason = cause instanceof Error ? cause.message : String(cause);
        const error =
          cause instanceof DeckError
            ? cause
            : new DeckError(
                `Cannot film ${job.path}: ${reason}. Check the slide and output path.`,
                undefined,
                undefined,
                { cause },
              );
        if (!out) throw error;
        failures.push(`${job.path}: ${error.message}`);
        entries[index] = {
          step,
          state: "unverified",
          span: null,
          error: error.message,
          wallMs: Math.round(performance.now() - start),
        };
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(4, jobs.length) }, worker));
  if (out) await writeFile(join(out, "index.json"), `${JSON.stringify(entries, null, 2)}\n`);
  if (failures.length) throw new DeckError(failures.join("\n"));
}

async function filmOne(settings: Settings, job: Job) {
  const { browser, built, viewport, dir } = settings;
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
      return await writeFilm(settings, job, pass, progress);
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

function invalidFrames(value: string) {
  return new DeckError(`Invalid --frames "${value}". Use a whole number from 2 to 24.`);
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
  { browser, viewport, count, video }: Settings,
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
      await writeFile(job.path, await contactSheet(page, frames, times, count));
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
