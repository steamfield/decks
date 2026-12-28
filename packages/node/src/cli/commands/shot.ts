import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { defineCommand } from "citty";
import type { Browser } from "playwright-core";
import { launchBrowser, openBuiltDeck, openBuiltPage } from "../../dev/browser";
import { DeckError } from "../../dev/errors";
import { liveShot } from "../../dev/live-shot";
import { openPixelReader } from "../../dev/pixels";
import { watchScene } from "../../dev/scene";
import { build } from "../../dev/server";
import { scanSlides } from "../../mdx/slides";
import { commandPositionals, wholeNumber } from "../command-args";
import { resolveDeck } from "../registry";

export const shot = defineCommand({
  meta: { name: "decks shot", description: "Screenshot one frame of a deck" },
  args: {
    deck: { type: "positional", required: true, description: "Deck alias or directory" },
    slide: { type: "positional", required: true, description: "Slide number" },
    clicks: { type: "positional", required: false, description: "Click step (default 0)" },
    out: { type: "string", description: "PNG path" },
    width: { type: "string", default: "1920", description: "PNG width" },
    height: { type: "string", default: "1080", description: "PNG height" },
    live: { type: "boolean", description: "Wait for the slide's canvas and shoot it running" },
  },
  setup({ rawArgs }) {
    const positionals = commandPositionals(rawArgs, {
      out: { type: "string" },
      width: { type: "string" },
      height: { type: "string" },
      live: { type: "boolean" },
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
    const clicks = wholeNumber(args.clicks ?? "0", "clicks", 0);
    const width = wholeNumber(args.width, "width", 1);
    const height = wholeNumber(args.height, "height", 1);
    const meta = slides[slide - 1];
    if (!meta) throw new DeckError(`Unknown slide ${slide}. Use 1 through ${slides.length}.`);
    if (clicks > meta.meta.clicks)
      throw new DeckError(`Slide ${slide} has ${meta.meta.clicks} clicks, got ${clicks}.`);
    const out = resolve(args.out ?? `slide-${slide}-c${clicks}.png`);
    const browser = await launchBrowser();
    let outDir: string | undefined;
    try {
      outDir = await mkdtemp(join(tmpdir(), "decks-shot-"));
      await build(deck, { outDir, base: "./", ogImage: false });
      await mkdir(dirname(out), { recursive: true });
      const hash = `#/${slide}?clicks=${clicks}`;
      if (args.live) {
        await shootLive(browser, outDir, hash, { width, height }, slide, out);
        return;
      }
      const capture = await openBuiltDeck(browser, outDir, "./", `?motion=instant${hash}`, {
        width,
        height,
      });
      try {
        await capture.page.screenshot({ path: out, type: "png" });
        console.log(out);
      } finally {
        await capture.close();
      }
    } finally {
      await browser.close();
      if (outDir) await rm(outDir, { recursive: true, force: true });
    }
  },
});

/**
 * Writes the picture whatever it shows, then fails unless the scene is running in it: a still made
 * from the same scene looks right in a picture.
 */
async function shootLive(
  browser: Browser,
  built: string,
  hash: string,
  viewport: { width: number; height: number },
  slide: number,
  out: string,
) {
  const pixels = await openPixelReader(browser);
  const capture = await openBuiltPage(browser, built, "./", hash, viewport, watchScene);
  try {
    const { picture, answer, reason } = await liveShot(capture.page, pixels);
    await writeFile(out, picture);
    const errors = capture.errors.length ? ` The page reported: ${capture.errors.join("; ")}` : "";
    if (answer !== "live" || errors)
      throw new DeckError(
        `${answer ? `${answer}: slide` : "Slide"} ${slide} ${reason}. Picture: ${out}.${errors}`,
      );
    console.log(`${answer} ${out}`);
  } finally {
    await capture.close();
  }
}
