/** Films navigation steps or a fixed duration of a live scene. */
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { defineCommand } from "citty";
import { MissingChromiumError } from "../../dev/browser";
import { DeckError } from "../../dev/errors";
import { filmPlan, type Job } from "../../dev/film-plan";
import { filmSeconds } from "../../dev/film-seconds";
import { filmStep } from "../../dev/film-step";
import { build } from "../../dev/server";
import { runSteps } from "../../dev/step-queue";
import { scanSlides } from "../../mdx/slides";
import { commandPositionals, wholeNumber } from "../command-args";
import { resolveDeck } from "../registry";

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
    seconds: { type: "string", description: "Seconds of a live scene to film (1–30)" },
    frames: { type: "string", description: "Frames on the sheet (2–24)" },
    out: { type: "string", description: "Output path or batch directory" },
    width: { type: "string", default: "1280", description: "Frame and sheet width" },
    height: { type: "string", default: "720", description: "Frame height" },
  },
  setup({ rawArgs }) {
    const frameOption = rawArgs.indexOf("--frames");
    const frameValue = rawArgs[frameOption + 1];
    if (frameOption >= 0 && frameValue && /^-\d/.test(frameValue)) throw invalidFrames(frameValue);
    const secondsOption = rawArgs.indexOf("--seconds");
    const secondsValue = rawArgs[secondsOption + 1];
    if (secondsOption >= 0 && secondsValue && /^-\d/.test(secondsValue))
      throw invalidSeconds(secondsValue);
    const positionals = commandPositionals(rawArgs, {
      all: { type: "boolean" },
      back: { type: "boolean" },
      video: { type: "boolean" },
      seconds: { type: "string" },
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
    const clicks = slides.map((s) => s.meta.clicks);
    const video = args.video ?? false;
    const timed =
      args.seconds === undefined ? undefined : timedScene(args.seconds, args, clicks, slide, click);
    if (args.video && args.frames !== undefined)
      throw new DeckError("Cannot combine --video and --frames. Remove --frames.");
    const frames = args.frames ?? "6";
    const count = Number(frames);
    if (!/^\d+$/.test(frames) || count < 2 || count > 24) throw invalidFrames(frames);
    const plan =
      timed ??
      filmPlan(clicks, slide, click, args.all ?? false, args.back ?? false, video, args.out);
    const { out, batch } = plan;
    await prepareOutput(batch ? out : dirname(out));
    const built = await mkdtemp(join(tmpdir(), "decks-film-"));
    try {
      await build(deck, { outDir: built, base: "./", ogImage: false });
      const settings = { built, dir: deck.dir, viewport: { width, height }, count, video };
      if ("seconds" in plan)
        await filmSeconds({ ...settings, seconds: plan.seconds }, plan.slide, plan.click, out);
      else await runJobs(plan.jobs, (job) => filmStep(settings, job), batch ? out : undefined);
      console.log(out);
    } finally {
      await rm(built, { recursive: true, force: true });
    }
  },
});

function invalidSeconds(value: string) {
  return new DeckError(`Invalid --seconds "${value}". Use a whole number from 1 to 30.`);
}

function timedScene(
  value: string,
  args: { all?: boolean; back?: boolean; video?: boolean; out?: string },
  clicks: number[],
  slide: number | undefined,
  click = 0,
) {
  const seconds = Number(value);
  if (!/^\d+$/.test(value) || seconds < 1 || seconds > 30) throw invalidSeconds(value);
  for (const flag of ["all", "back", "video"] as const)
    if (args[flag]) throw new DeckError(`Cannot combine --seconds and --${flag}. Remove one.`);
  if (slide === undefined) throw new DeckError("Pass a slide number with --seconds.");
  const max = clicks[slide - 1];
  if (max === undefined)
    throw new DeckError(`Unknown slide ${slide}. Use 1 through ${clicks.length}.`);
  if (click > max) throw new DeckError(`Slide ${slide} has ${max} clicks, got ${click}.`);
  return { slide, click, seconds, batch: false, out: resolve(args.out ?? "film.png") };
}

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
  await runSteps(jobs, async (job, index) => {
    const start = performance.now();
    const { step } = job;
    try {
      entries[index] = {
        step,
        ...(await run(job)),
        wallMs: Math.round(performance.now() - start),
      };
    } catch (cause) {
      // Every other step would fail the same way.
      if (cause instanceof MissingChromiumError) throw cause;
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
  });
  if (out) await writeFile(join(out, "index.json"), `${JSON.stringify(entries, null, 2)}\n`);
  if (failures.length) throw new DeckError(failures.join("\n"));
}

function invalidFrames(value: string) {
  return new DeckError(`Invalid --frames "${value}". Use a whole number from 2 to 24.`);
}
