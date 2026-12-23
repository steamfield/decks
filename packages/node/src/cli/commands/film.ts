/** Films one navigation step as a sheet or video. */
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { defineCommand } from "citty";
import type { Browser } from "playwright-core";
import { launchBrowser, openBuiltDeck, openBuiltPage } from "../../dev/browser";
import { contactSheet } from "../../dev/contact-sheet";
import { DeckError } from "../../dev/errors";
import { captureFrames, FilmMismatchError } from "../../dev/film-capture";
import { encodeVideo } from "../../dev/film-video";
import { installStepClock, type Step, startOf } from "../../dev/play-step";
import { build } from "../../dev/server";
import { scanSlides } from "../../mdx/slides";
import { commandPositionals, wholeNumber } from "../command-args";
import { resolveDeck } from "../registry";

/** Capture one step. @throws {DeckError} For invalid options or failed capture. */
export const film = defineCommand({
  meta: {
    name: "decks film",
    description: "Capture the motion of one click as a contact sheet or video",
  },
  args: {
    video: { type: "boolean", description: "Write a 60 fps H.264 video" },
    deck: { type: "positional", required: true, description: "Deck alias or directory" },
    slide: { type: "positional", required: true, description: "Destination slide" },
    click: { type: "positional", description: "Destination click (default 0)", required: false },
    frames: { type: "string", description: "Frames on the sheet (2–24)" },
    out: { type: "string", description: "Output PNG or MP4 path" },
    width: { type: "string", default: "1280", description: "Frame and sheet width" },
    height: { type: "string", default: "720", description: "Frame height" },
  },
  setup({ rawArgs }) {
    const frameOption = rawArgs.indexOf("--frames");
    const frameValue = rawArgs[frameOption + 1];
    if (frameOption >= 0 && frameValue && /^-\d/.test(frameValue)) throw invalidFrames(frameValue);
    const positionals = commandPositionals(rawArgs, {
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
    const slide = wholeNumber(args.slide, "slide", 1);
    const click = wholeNumber(args.click ?? "0", "click", 0);
    const width = wholeNumber(args.width, "width", 1);
    const height = wholeNumber(args.height, "height", 1);
    if (args.video && args.frames !== undefined)
      throw new DeckError("Cannot combine --video and --frames. Remove --frames.");
    const out = resolve(args.out ?? (args.video ? "film.mp4" : "film.png"));
    if (args.video && !out.endsWith(".mp4"))
      throw new DeckError(`Invalid --out "${args.out}". Use a .mp4 path with --video.`);
    const frames = args.frames ?? "6";
    const count = Number(frames);
    if (!/^\d+$/.test(frames) || count < 2 || count > 24) throw invalidFrames(frames);
    const target = slides[slide - 1];
    if (!target) throw new DeckError(`Unknown slide ${slide}. Use 1 through ${slides.length}.`);
    if (click > target.meta.clicks)
      throw new DeckError(`Slide ${slide} has ${target.meta.clicks} clicks, got ${click}.`);
    if (slide === 1 && click === 0)
      throw new DeckError("nothing precedes slide 1 click 0; film a later step");
    const previous = click ? slide : slide - 1;
    const previousClick = click ? click - 1 : (slides[previous - 1]?.meta.clicks ?? 0);
    const step = { from: { slide: previous, click: previousClick }, to: { slide, click } };
    const path = startOf(step);

    const browser = await launchBrowser();
    let outDir: string | undefined;
    try {
      outDir = await mkdtemp(join(tmpdir(), "decks-film-"));
      await build(deck, { outDir, base: "./", ogImage: false });
      const built = outDir;
      const viewport = { width, height };
      const open = () => openBuiltPage(browser, built, "./", path, viewport, installStepClock);
      const pass = (times?: number[]) => filmPass(open, deck.dir, step, times);
      try {
        await writeFilm(browser, pass, viewport, out, count, args.video ?? false);
      } catch (cause) {
        if (!(cause instanceof FilmMismatchError)) throw cause;
        const stills = await writeStills(browser, built, out, { width, height }, [
          ["before", path],
          ["after", `#/${slide}?clicks=${click}`],
        ]);
        throw new DeckError(
          `unverified: ${cause.position} motion (passes measured ${cause.first} ms and ${cause.second} ms); stills written: ${stills.join(", ")}\n${cause.message}`,
          undefined,
          undefined,
          { cause },
        );
      }
      console.log(out);
    } finally {
      await browser.close();
      if (outDir) await rm(outDir, { recursive: true, force: true });
    }
  },
});

/**
 * Screenshots each `[name, hash]` step of the built deck with instant motion, beside `out` as
 * `<out stem>-<name>.png`, and returns the paths written.
 */
async function writeStills(
  browser: Browser,
  built: string,
  out: string,
  viewport: { width: number; height: number },
  steps: [name: string, hash: string][],
): Promise<string[]> {
  const stem = out.replace(/\.[^./]+$/, "");
  await mkdir(dirname(out), { recursive: true });
  const paths: string[] = [];
  for (const [name, hash] of steps) {
    const still = `${stem}-${name}.png`;
    const capture = await openBuiltDeck(browser, built, "./", `?motion=instant${hash}`, viewport);
    try {
      await capture.page.screenshot({ path: still, type: "png" });
    } finally {
      await capture.close();
    }
    paths.push(still);
  }
  return paths;
}

function invalidFrames(value: string) {
  return new DeckError(`Invalid --frames "${value}". Use a whole number from 2 to 24.`);
}

/** Evenly spaced frame times over a step's span: the first at 0, the last at the span. */
export function frameTimes(span: number, count: number): number[] {
  return Array.from({ length: count }, (_, i) => Math.round((i * span) / (count - 1)));
}

function videoTimes(span: number) {
  const times: number[] = [];
  for (let tick = 0; Math.round((tick * 1000) / 60) < span; tick++) {
    times.push(Math.round((tick * 1000) / 60));
  }
  times.push(span);
  return times;
}

async function* videoFrames(source: AsyncIterable<Buffer>) {
  let last: Buffer | undefined;
  for await (const frame of source) {
    yield frame;
    last = frame;
  }
  if (last) for (let i = 0; i < 30; i++) yield last;
}

async function* filmPass(
  open: () => ReturnType<typeof openBuiltPage>,
  dir: string,
  step: Step,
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
      span = yield* captureFrames(capture.page, step, times);
    } catch (cause) {
      throw capture.errors.length ? pageErrors(cause) : cause;
    }
    if (capture.errors.length) throw pageErrors();
    return span;
  } finally {
    await capture.close();
  }
}

async function writeFilm(
  browser: Browser,
  pass: (times?: number[]) => ReturnType<typeof filmPass>,
  viewport: { width: number; height: number },
  out: string,
  count: number,
  video: boolean,
) {
  const measurement = await pass().next();
  if (!measurement.done) throw new DeckError("Unexpected frame during measurement");
  const span = measurement.value;
  await mkdir(dirname(out), { recursive: true });

  if (video) {
    await encodeVideo(videoFrames(pass(videoTimes(span))), out, 60);
  } else {
    const times = frameTimes(span, count);
    const sheet: Buffer[] = [];
    for await (const frame of pass(times)) sheet.push(frame);
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
    await writeFile(out, await contactSheet(page, sheet, times));
  }
}
