import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { defineCommand } from "citty";
import type { Browser } from "playwright-core";
import { launchBrowser, openBuiltDeck, openBuiltPage } from "../../dev/browser";
import { contactSheet } from "../../dev/contact-sheet";
import { DeckError } from "../../dev/errors";
import { captureStep, FilmMismatchError, installFilmClock } from "../../dev/film-capture";
import { build } from "../../dev/server";
import { scanSlides } from "../../mdx/slides";
import { commandPositionals, wholeNumber } from "../command-args";
import { resolveDeck } from "../registry";

export const film = defineCommand({
  meta: { name: "decks film", description: "Capture the motion of one click as a contact sheet" },
  args: {
    deck: { type: "positional", required: true, description: "Deck alias or directory" },
    slide: { type: "positional", required: true, description: "Destination slide" },
    click: { type: "positional", description: "Destination click (default 0)", required: false },
    frames: { type: "string", default: "6", description: "Frames on the sheet (2–24)" },
    out: { type: "string", default: "film.png", description: "Output PNG path" },
    width: { type: "string", default: "1280", description: "Frame and sheet width" },
    height: { type: "string", default: "720", description: "Frame height" },
  },
  setup({ rawArgs }) {
    const frameOption = rawArgs.indexOf("--frames");
    const frameValue = rawArgs[frameOption + 1];
    if (frameOption >= 0 && frameValue && /^-\d/.test(frameValue)) throw invalidFrames(frameValue);
    const positionals = commandPositionals(rawArgs, {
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
    const count = Number(args.frames);
    if (!/^\d+$/.test(args.frames) || count < 2 || count > 24) throw invalidFrames(args.frames);
    const target = slides[slide - 1];
    if (!target) throw new DeckError(`Unknown slide ${slide}. Use 1 through ${slides.length}.`);
    if (click > target.meta.clicks)
      throw new DeckError(`Slide ${slide} has ${target.meta.clicks} clicks, got ${click}.`);
    if (slide === 1 && click === 0)
      throw new DeckError("nothing precedes slide 1 click 0; film a later step");
    const previous = click ? slide : slide - 1;
    const previousClick = click ? click - 1 : slides[previous - 1]?.meta.clicks;
    const path = `#/${previous}?clicks=${previousClick}`;
    const out = resolve(args.out);
    const browser = await launchBrowser();
    let outDir: string | undefined;
    try {
      outDir = await mkdtemp(join(tmpdir(), "decks-film-"));
      await build(deck, { outDir, base: "./", ogImage: false });
      const pass = async (dir: string, times?: number[]) => {
        const capture = await openBuiltPage(
          browser,
          dir,
          "./",
          path,
          { width, height },
          installFilmClock,
        );
        const pageErrors = (cause?: unknown) => {
          const message = `Cannot film ${deck.dir}: ${capture.errors.join("; ")}`;
          return new DeckError(message, undefined, undefined, { cause });
        };
        try {
          const result = await captureStep(capture.page, slide, click, times).catch((cause) => {
            // A page error usually explains the timeout or failed seek that followed it.
            throw capture.errors.length ? pageErrors(cause) : cause;
          });
          if (capture.errors.length) throw pageErrors();
          return result;
        } finally {
          await capture.close();
        }
      };
      const { span } = await pass(outDir);
      const times = frameTimes(span, count);
      const built = outDir;
      const { frames } = await pass(built, times).catch(async (cause) => {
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
      });
      const sheetPage = await browser.newPage({
        viewport: { width, height },
        deviceScaleFactor: 1,
      });
      const png = await contactSheet(sheetPage, frames, times);
      await mkdir(dirname(out), { recursive: true });
      await writeFile(out, png);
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
  const stem = out.replace(/\.png$/i, "");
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
