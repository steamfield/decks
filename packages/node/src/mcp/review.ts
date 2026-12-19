/**
 * review_slide's work: an image of one slide at arrival and each click, then `decks check` and
 * `decks inspect --slide N --every-click`, reported through review-report.ts.
 */
import { join, relative } from "node:path";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { readRegistry } from "../cli/registry";
import { loadDeck } from "../dev/config";
import { DeckError } from "../dev/errors";
import { scanSlides } from "../mdx/slides";
import type { createCapture } from "./capture";
import { checkDecks } from "./check";
import { reviewReport } from "./review-report";
import { deckFile } from "./workspace";

/**
 * Reviews slide `slide` of `deck`. A click that fails to capture is named as unverified while
 * the others are still returned, and an inspect that fails is reported, not thrown.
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
  for (let click = 0; click < steps; click++) {
    const label = click === 0 ? "click 0 (arrival)" : `click ${click}`;
    try {
      const png = await capture.screenshot(deck, slide, click, signal);
      content.push(
        { type: "text", text: `Slide ${slide}, ${label}:` },
        { type: "image", data: png.toString("base64"), mimeType: "image/png" },
      );
    } catch (cause) {
      // An abort is not a failed capture: it ends the review.
      if (!(cause instanceof DeckError)) throw cause;
      unverified.push(`${label}: ${cause.message}`);
    }
    await onStep(click + 1, total, `Slide ${slide}, ${label}`);
  }
  const check = await checkDecks(root, signal);
  await onStep(steps + 1, total, "decks check");
  const inspect = await capture.inspectSlide(deck, slide, signal).catch((cause: unknown) => {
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
