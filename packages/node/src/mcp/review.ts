/**
 * review_slide's work: an image of one slide at arrival and each click, then `decks check` and
 * `decks inspect --slide N --every-click`, reported through review-report.ts. The images and
 * inspect share one build.
 */
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { Browser } from "playwright-core";
import { readRegistry } from "../cli/registry";
import { openPreviewPage, startPreview, waitForCapture } from "../dev/browser";
import { loadDeck } from "../dev/config";
import { DeckError } from "../dev/errors";
import { scanSlides } from "../mdx/slides";
import { type createCapture, imageSize, untilAborted } from "./capture";
import { checkDecks } from "./check";
import { reviewReport } from "./review-report";
import { deckFile } from "./workspace";

/**
 * Reviews slide `slide` of `deck`. A click that fails to capture is named as unverified while
 * the others are still returned, and an inspect that fails is reported, not thrown. A deck that
 * cannot build fails every click and inspect with the build's error.
 *
 * @param onStep - Called after each click's image (taken or not), then after check and after
 * inspect, with the steps done and the total.
 * @throws {DeckError} When the slide number is out of range, in `decks shot`'s words.
 * @throws {Error} The AbortError when `signal` aborts.
 */
export async function reviewSlide(
  root: string,
  capture: ReturnType<typeof createCapture>,
  deck: string,
  slide: number,
  signal: AbortSignal,
  onStep: (done: number, total: number, message: string) => Promise<void>,
): Promise<CallToolResult> {
  const dir = deckFile(root, deck);
  const slides = await scanSlides(await loadDeck(dir, deck));
  const meta = slides[slide - 1]?.meta;
  if (!meta) throw new DeckError(`Unknown slide ${slide}. Use 1 through ${slides.length}.`);
  const steps = meta.clicks + 1;
  const total = steps + 2;
  const content: CallToolResult["content"] = [];
  const unverified: string[] = [];
  const outDir = await mkdtemp(join(tmpdir(), "decks-review-"));
  try {
    const built = capture.buildForCapture(deck, outDir, signal);
    const buildFailure = await built.then(
      () => undefined,
      (cause: unknown) => captureFailure(cause, signal, `Cannot prepare ${deck} for capture`),
    );
    const shots = slideClicks(capture, buildFailure ?? outDir, deck, slide, meta.clicks, signal);
    for await (const shot of shots) {
      const label = shot.click === 0 ? "click 0 (arrival)" : `click ${shot.click}`;
      if ("failure" in shot) unverified.push(`${label}: ${shot.failure.message}`);
      else
        content.push(
          { type: "text", text: `Slide ${slide}, ${label}:` },
          { type: "image", data: shot.png.toString("base64"), mimeType: "image/png" },
        );
      await onStep(shot.click + 1, total, `Slide ${slide}, ${label}`);
    }
    const check = await checkDecks(root, signal);
    await onStep(steps + 1, total, "decks check");
    const inspected = buildFailure
      ? Promise.reject(buildFailure)
      : capture.inspectSlide(deck, slide, outDir, signal);
    const inspect = await inspected.catch((cause: unknown) => {
      if (!(cause instanceof DeckError)) throw cause;
      return { code: 1, output: cause.message };
    });
    await onStep(total, total, "decks inspect --every-click");
    const report = reviewReport({
      slide,
      files: await slidePaths(root, dir, deck, meta.file),
      steps,
      unverified,
      check,
      inspect,
    });
    return { content: [...content, { type: "text", text: report.text }], isError: report.isError };
  } finally {
    await rm(outDir, { recursive: true, force: true });
  }
}

/**
 * The slide's path as `decks check` prints it, the registry's `dir` joined with the file, then
 * from the decks folder as lint and media errors print it, when that differs.
 */
async function slidePaths(
  root: string,
  dir: string,
  deck: string,
  file: string,
): Promise<string[]> {
  // The server works from the decks folder, so this reads the decks.json check reads.
  const entry = (await readRegistry()).decks.find(({ alias }) => alias === deck);
  const fromRoot = relative(root, join(dir, file));
  const checked = entry ? join(entry.dir, file) : fromRoot;
  return checked === fromRoot ? [checked] : [checked, fromRoot];
}

type Preview = Awaited<ReturnType<typeof startPreview>>;

/**
 * The slide at clicks 0 through `lastClick` as PNGs, in order, from one Chromium, each click on a
 * fresh page. A click that cannot be captured yields its failure and the next click still runs; a
 * failure every click shares (the build, Chromium) is yielded for each. The preview and browser
 * are released however the loop ends.
 *
 * @param built - The folder the deck was built in, or why it could not be built.
 *
 * @throws {Error} The abort reason, or the CLI's AbortError, when `signal` aborts.
 */
async function* slideClicks(
  capture: ReturnType<typeof createCapture>,
  built: string | DeckError,
  deck: string,
  slide: number,
  lastClick: number,
  signal: AbortSignal,
): AsyncGenerator<{ click: number; png: Buffer } | { click: number; failure: DeckError }> {
  const held: { browser?: Browser; preview?: Preview } = {};
  try {
    const served =
      built instanceof DeckError
        ? built
        : await serveBuild(capture, built, held, signal).catch((cause: unknown) =>
            captureFailure(cause, signal, `Cannot prepare ${deck} for capture`),
          );
    for (let click = 0; click <= lastClick; click++) {
      signal.throwIfAborted();
      if (served instanceof DeckError) {
        yield { click, failure: served };
        continue;
      }
      const shot = untilAborted(shootClick(served.browser, served.preview, slide, click), signal);
      yield await shot.then(
        (png) => ({ click, png }),
        (cause: unknown) => ({
          click,
          failure: captureFailure(cause, signal, `Cannot capture slide ${slide} click ${click}`),
        }),
      );
    }
  } finally {
    try {
      await held.preview?.close();
    } finally {
      await held.browser?.close();
    }
  }
}

/**
 * Launches Chromium and previews the build in `outDir`, recording each in `held` as soon as it
 * exists so the caller releases it.
 */
async function serveBuild(
  capture: ReturnType<typeof createCapture>,
  outDir: string,
  held: { browser?: Browser; preview?: Preview },
  signal: AbortSignal,
): Promise<{ browser: Browser; preview: Preview }> {
  const browser = await capture.launchChromium(signal);
  held.browser = browser;
  signal.throwIfAborted();
  const preview = await startPreview(outDir, "./");
  held.preview = preview;
  signal.throwIfAborted();
  return { browser, preview };
}

/**
 * Opens click `click` of `slide` on a fresh page of a running preview, waits for it to settle
 * and returns it as a PNG. The page closes either way. An image that fails to load stays in the
 * picture, because inspect names it in the same report.
 *
 * @throws {DeckError} When the page logs any other error before it settles, or does not settle.
 */
async function shootClick(
  browser: Browser,
  preview: Preview,
  slide: number,
  click: number,
): Promise<Buffer> {
  const path = `?motion=instant#/${slide}?clicks=${click}`;
  const { page, errorsBesidesImages, close } = await openPreviewPage(
    browser,
    preview,
    path,
    imageSize,
  );
  try {
    await waitForCapture(page);
    const errors = await errorsBesidesImages();
    if (errors.length)
      throw new DeckError(`Cannot capture slide ${slide} click ${click}: ${errors.join("; ")}`);
    return await page.screenshot({ type: "png" });
  } finally {
    await close();
  }
}

/**
 * A failed capture as a DeckError naming `context`, kept as it is when it already is one. A
 * browser that crashed mid-review fails here like any other click, so earlier images survive.
 *
 * @throws {Error} The cancellation reason when `signal` has aborted: an abort ends the review.
 */
function captureFailure(cause: unknown, signal: AbortSignal, context: string): DeckError {
  signal.throwIfAborted();
  if (cause instanceof DeckError) return cause;
  const message = cause instanceof Error ? cause.message : String(cause);
  return new DeckError(`${context}: ${message}`, undefined, undefined, { cause });
}
