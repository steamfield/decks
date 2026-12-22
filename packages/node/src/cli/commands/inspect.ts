import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { formatHash } from "@react-decks/core";
import { defineCommand } from "citty";
import { errors, type Page } from "playwright-core";
import { launchBrowser, openPreviewPage, startPreview, waitForCapture } from "../../dev/browser";
import { DeckError } from "../../dev/errors";
import { layoutFindings } from "../../dev/layout-findings";
import { build } from "../../dev/server";
import { type ScannedSlide, scanSlides } from "../../mdx/slides";
import { commandPositionals, wholeNumber } from "../command-args";
import { resolveDeck } from "../registry";

const maxFindingsPerSlide = 10;

/** A hash write is synchronous. The slide root changes only once React commits that click. */
async function goToHash(page: Page, hash: string, slide: number, click: number): Promise<void> {
  const target = JSON.stringify(hash);
  const selector = `[data-deck-active][data-deck-slide="${slide}"][data-deck-click="${click}"]`;
  await page.evaluate(`location.hash = ${target}`);
  try {
    // If the deck redirects, let layoutFindings report the actual destination after settle.
    await page.waitForFunction(
      `location.hash !== ${target} || document.querySelector('${selector}') !== null`,
    );
  } catch (cause) {
    if (!(cause instanceof errors.TimeoutError)) throw cause;
    const current = await page.evaluate<string>("location.hash");
    throw new DeckError(
      `Timed out waiting for the deck to render ${hash}. Its hash is ${JSON.stringify(current)}.`,
      undefined,
      undefined,
      { cause },
    );
  }
}

/**
 * The slides to inspect: every visible slide, or only the one `--slide` names.
 *
 * @throws {DeckError} When `--slide` is not a slide number, in `decks shot`'s words.
 */
function inspectedSlides(
  slides: readonly ScannedSlide[],
  slide: string | undefined,
): readonly ScannedSlide[] {
  if (slide === undefined) return slides;
  const number = wholeNumber(slide, "slide", 1);
  const only = slides[number - 1];
  if (!only) throw new DeckError(`Unknown slide ${number}. Use 1 through ${slides.length}.`);
  return [only];
}

export const inspect = defineCommand({
  meta: {
    name: "decks inspect",
    description: "Report content that overflows the canvas or its own box",
  },
  args: {
    deck: { type: "positional", required: true, description: "Deck alias or directory" },
    width: { type: "string", default: "1920", description: "Viewport width" },
    height: { type: "string", default: "1080", description: "Viewport height" },
    "every-click": {
      type: "boolean",
      default: false,
      description: "Check each slide on arrival and at every click, not only its last click",
    },
    slide: { type: "string", description: "Inspect only this slide number" },
  },
  setup({ rawArgs }) {
    const positionals = commandPositionals(rawArgs, {
      width: { type: "string" },
      height: { type: "string" },
      "every-click": { type: "boolean" },
      slide: { type: "string" },
    });
    if (positionals.length > 1)
      throw new DeckError(
        `Unexpected argument "${positionals[1]}". Pass one deck alias or directory.`,
      );
  },
  async run({ args }) {
    const { deck } = await resolveDeck(args.deck);
    const width = wholeNumber(args.width, "width", 1);
    const height = wholeNumber(args.height, "height", 1);
    const slides = await inspectedSlides(await scanSlides(deck), args.slide);
    const outDir = await mkdtemp(join(tmpdir(), "decks-inspect-"));
    let findingsCount = 0;
    let slidesWithFindings = 0;
    try {
      await build(deck, { outDir, base: "./", ogImage: false });
      // One preview serves every slide; each slide gets a fresh page.
      const preview = await startPreview(outDir, "./");
      try {
        const browser = await launchBrowser();
        try {
          for (const { meta } of slides) {
            const clicks = args["every-click"]
              ? Array.from({ length: meta.clicks + 1 }, (_, click) => click)
              : [meta.clicks];
            let slideHasFindings = false;
            let capture: Awaited<ReturnType<typeof openPreviewPage>> | undefined;
            // One page per slide; later clicks move it by hash instead of reloading.
            try {
              for (const click of clicks) {
                const position = args["every-click"]
                  ? `slide ${meta.no} click ${click}`
                  : `slide ${meta.no}`;
                const label = `${position} (${basename(meta.file)})`;
                const hash = formatHash({ view: "play", slide: meta.no, click });
                try {
                  if (capture) await goToHash(capture.page, hash, meta.no, click);
                  else
                    capture = await openPreviewPage(browser, preview, `?motion=instant${hash}`, {
                      width,
                      height,
                    });
                  await waitForCapture(capture.page);
                  const findings = await layoutFindings(capture.page, meta.no, hash);
                  if (capture.errors.length > 0) throw new DeckError(capture.errors.join("; "));
                  if (findings.length > 0) slideHasFindings = true;
                  findingsCount += findings.length;
                  for (const { kind, pixels, side, selector, excerpt } of findings.slice(
                    0,
                    maxFindingsPerSlide,
                  ))
                    console.log(
                      `${label}: ${kind} by ${Math.round(pixels)}px ${side}: ${selector} ${JSON.stringify(excerpt)}`,
                    );
                  const omitted = findings.length - maxFindingsPerSlide;
                  if (omitted > 0) console.log(`... and ${omitted} more on ${position}`);
                } catch (cause) {
                  const message =
                    capture?.errors.join("; ") ||
                    (cause instanceof Error ? cause.message : String(cause));
                  const prefix = `Cannot capture ${outDir}: `;
                  const detail = message.startsWith(prefix)
                    ? message.slice(prefix.length)
                    : message;
                  throw new DeckError(`Cannot capture ${label}: ${detail}`, undefined, undefined, {
                    cause,
                  });
                }
              }
            } finally {
              await capture?.close();
            }
            if (slideHasFindings) slidesWithFindings++;
          }
        } finally {
          await browser.close();
        }
      } finally {
        await preview.close();
      }
    } finally {
      await rm(outDir, { recursive: true, force: true });
    }

    if (findingsCount === 0) {
      console.log(
        `no layout findings in ${slides.length} ${slides.length === 1 ? "slide" : "slides"}`,
      );
    } else {
      console.log(
        `${findingsCount} ${findingsCount === 1 ? "finding" : "findings"} in ${slidesWithFindings} ${slidesWithFindings === 1 ? "slide" : "slides"}`,
      );
      process.exitCode = 1;
    }
  },
});
