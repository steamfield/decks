/** Reports layout and motion problems on a built deck. */

import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { formatHash } from "@react-decks/core";
import { defineCommand } from "citty";
import { errors, type Page } from "playwright-core";
import { launchBrowser, openPreviewPage, startPreview, waitForCapture } from "../../dev/browser";
import { builtDeckBase } from "../../dev/built-deck";
import { contrastFindings, type FaintText } from "../../dev/contrast-findings";
import { DeckError, shellWord } from "../../dev/errors";
import { type Progress, withDeadline } from "../../dev/film-deadline";
import { layoutFindings } from "../../dev/layout-findings";
import { type MotionFinding, motionFindings } from "../../dev/motion-findings";
import { type StepTrace, traceStep } from "../../dev/motion-trace";
import { type Step, startOf } from "../../dev/play-step";
import { build } from "../../dev/server";
import { installStepClock } from "../../dev/step-clock";
import { runSteps } from "../../dev/step-queue";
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

function* steps(
  slides: readonly ScannedSlide[],
  selected: readonly ScannedSlide[],
): Generator<Step> {
  for (const {
    meta: { no: slide, clicks },
  } of selected) {
    const previous = slides[slide - 2]?.meta;
    yield {
      from: { slide: previous?.no ?? 1, click: previous?.clicks ?? 0 },
      to: { slide, click: 0 },
    };
    for (let click = 1; click <= clicks; click++) {
      const from = { slide, click: click - 1 },
        to = { slide, click };
      yield { from, to };
      yield { from: to, to: from };
    }
  }
}

function stepName({ from, to }: Step) {
  if (from.slide === to.slide && from.click > to.click)
    return `slide ${to.slide} Back to click ${to.click}`;
  return `slide ${to.slide} ${to.click ? `click ${to.click}` : "arrival"}`;
}

function describe(trace: StepTrace, findings: MotionFinding[]) {
  const lines = [`${stepName(trace)}: ${trace.span} ms, ${trace.tracks.length} moved`];
  for (const label of trace.surfaces) lines.push(`  ${label}`);
  for (const f of findings) {
    const shown = f.elements.slice(0, 3).join(", ");
    const more = f.elements.length > 3 ? ` and ${f.elements.length - 3} more` : "";
    const subject = shown ? `${shown}${more}. ` : "";
    lines.push(`  ${f.kind} ${f.start}–${f.stop} ms: ${subject}${f.try}`);
  }
  return lines.join("\n");
}

async function inspectMotion(
  browser: Awaited<ReturnType<typeof launchBrowser>>,
  preview: Awaited<ReturnType<typeof startPreview>>,
  plan: readonly Step[],
  viewport: { width: number; height: number },
  json: boolean,
) {
  const reports: string[] = [];
  let printed = 0;
  async function trace(step: Step) {
    const progress: Progress = { pass: "trace", time: 0, busy: "none" };
    let capture: Awaited<ReturnType<typeof openPreviewPage>> | undefined;
    try {
      capture = await openPreviewPage(browser, preview, startOf(step), viewport, installStepClock);
      const { page, errors } = capture;
      progress.page = page;
      const trace = await withDeadline(stepName(step), progress, () =>
        traceStep(page, step, progress),
      );
      if (errors.length) throw new DeckError(errors.join("; "));
      const findings = motionFindings(trace);
      if (findings.length) process.exitCode = 1;
      return json ? JSON.stringify({ ...trace, findings }) : describe(trace, findings);
    } catch (cause) {
      // One slide that cannot be traced should not cost the author the rest of the report.
      process.exitCode = 1;
      const thrown = cause instanceof Error ? cause.message : String(cause);
      // What the slide itself reported may explain a trace that never settled.
      const error = [...new Set([thrown, ...(capture?.errors ?? [])])].join("; ");
      return json
        ? JSON.stringify({ ...step, error })
        : `${stepName(step)}: could not be traced. ${error}`;
    } finally {
      await capture?.close();
    }
  }
  await runSteps(plan, async (step, index) => {
    reports[index] = await trace(step);
    if (json) return;
    for (let next = reports[printed]; next !== undefined; next = reports[++printed])
      console.log(next);
  });
  if (json) console.log(`[${reports.join(",")}]`);
}

/** `faint` holds the hard-to-read text of each state inspected, under the state's label. */
type SlideReport = {
  lines: string[];
  findings: number;
  faint: Map<string, FaintText[]>;
  unmeasured: number;
  error?: DeckError;
};

/** Checks one slide on a page of its own. Later clicks move that page by hash instead of reloading. */
async function inspectSlide(
  browser: Awaited<ReturnType<typeof launchBrowser>>,
  preview: Awaited<ReturnType<typeof startPreview>>,
  { meta }: ScannedSlide,
  viewport: { width: number; height: number },
  everyClick: boolean,
): Promise<SlideReport> {
  const report: SlideReport = { lines: [], findings: 0, faint: new Map(), unmeasured: 0 };
  const clicks = everyClick
    ? Array.from({ length: meta.clicks + 1 }, (_, click) => click)
    : [meta.clicks];
  let capture: Awaited<ReturnType<typeof openPreviewPage>> | undefined;
  try {
    for (const click of clicks) {
      const position = everyClick ? `slide ${meta.no} click ${click}` : `slide ${meta.no}`;
      const label = `${position} (${basename(meta.file)})`;
      const hash = formatHash({ view: "play", slide: meta.no, click });
      let errors: string[] | undefined;
      try {
        if (capture) await goToHash(capture.page, hash, meta.no, click);
        else capture = await openPreviewPage(browser, preview, `?motion=instant${hash}`, viewport);
        await waitForCapture(capture.page);
        const findings = await layoutFindings(capture.page, meta.no, hash);
        const contrast = await contrastFindings(capture.page, meta.no);
        errors = await capture.errorsBesidesImages();
        if (errors[0] !== undefined) throw new DeckError(errors[0]);
        report.unmeasured = Math.max(report.unmeasured, contrast.unmeasured);
        report.faint.set(label, contrast.faint);
        report.findings += findings.length;
        for (const finding of findings.slice(0, maxFindingsPerSlide)) {
          if (finding.kind === "image") {
            report.lines.push(`${label}: image failed to load: ${JSON.stringify(finding.src)}`);
            continue;
          }
          const { kind, pixels, side, selector, excerpt } = finding;
          report.lines.push(
            `${label}: ${kind} by ${Math.round(pixels)}px ${side}: ${selector} ${JSON.stringify(excerpt)}`,
          );
        }
        const omitted = findings.length - maxFindingsPerSlide;
        if (omitted > 0) report.lines.push(`... and ${omitted} more on ${position}`);
      } catch (cause) {
        const thrown = cause instanceof Error ? cause.message : String(cause);
        const message = [...new Set([thrown, ...(errors ?? capture?.errors ?? [])])].join("\n");
        const prefix = `Cannot capture ${preview.outDir}: `;
        const detail = message.startsWith(prefix) ? message.slice(prefix.length) : message;
        const origin = capture?.uncaught.length
          ? "\nThis page error may come from a mounted neighbor."
          : "";
        report.error = new DeckError(
          `Cannot capture ${label}: ${detail}${origin}`,
          undefined,
          undefined,
          {
            cause,
          },
        );
        return report;
      }
    }
    return report;
  } finally {
    await capture?.close();
  }
}

/** One note per selector for the faint text not in `noted` yet, led by its hardest to read. */
function contrastNotes(label: string, faint: readonly FaintText[], noted: Set<string>): string[] {
  const groups = new Map<string, FaintText[]>();
  for (const text of faint) {
    const key = `${text.selector} ${text.excerpt}`;
    if (noted.has(key)) continue;
    noted.add(key);
    groups.set(text.selector, [...(groups.get(text.selector) ?? []), text]);
  }
  return [...groups.values()].map((texts) => {
    const { ratio, needed, selector, excerpt } = texts.reduce((worst, text) =>
      text.ratio < worst.ratio ? text : worst,
    );
    const others = texts.length > 1 ? ` and ${texts.length - 1} more` : "";
    // Cut, not rounded: 4.46 against a needed 4.5 must not read as 4.5.
    return `note: ${label}: contrast ${Math.floor(ratio * 10) / 10}:1, needs ${needed}:1: ${selector} ${JSON.stringify(excerpt)}${others}`;
  });
}

/** Checks the slides side by side and prints their findings in slide order, up to a failed one. */
async function inspectLayout(
  browser: Awaited<ReturnType<typeof launchBrowser>>,
  preview: Awaited<ReturnType<typeof startPreview>>,
  slides: readonly ScannedSlide[],
  viewport: { width: number; height: number },
  everyClick: boolean,
) {
  const reports: SlideReport[] = [];
  const totals = { findings: 0, slides: 0, unmeasured: 0 };
  const noted = new Set<string>();
  let printed = 0;
  await runSteps(slides, async (slide, index) => {
    reports[index] = await inspectSlide(browser, preview, slide, viewport, everyClick);
    for (let next = reports[printed]; next !== undefined; next = reports[++printed]) {
      for (const line of next.lines.splice(0)) console.log(line);
      for (const [label, faint] of next.faint)
        for (const line of contrastNotes(label, faint, noted)) console.log(line);
      next.faint.clear();
      // The queue stops here: `printed` stays on this slide, so nothing after it is printed.
      if (next.error) throw next.error;
      totals.findings += next.findings;
      totals.unmeasured += next.unmeasured;
      if (next.findings > 0) totals.slides++;
    }
  });
  return totals;
}

/** Inspect one deck. @throws {DeckError} For invalid arguments or failed capture. */
export const inspect = defineCommand({
  meta: {
    name: "decks inspect",
    description: "Report layout overflow and faint text, or inspect motion",
  },
  args: {
    deck: { type: "positional", required: true, description: "Deck alias or directory" },
    motion: { type: "boolean", description: "Trace arrivals, clicks and Back" },
    json: { type: "boolean", description: "Print motion traces as JSON" },
    width: { type: "string", default: "1920", description: "Viewport width" },
    height: { type: "string", default: "1080", description: "Viewport height" },
    "every-click": {
      type: "boolean",
      default: false,
      description: "Check each slide on arrival and at every click, not only its last click",
    },
    slide: { type: "string", description: "Inspect only this slide number" },
    built: {
      type: "string",
      description: "Inspect this folder from decks build, without building",
    },
  },
  setup({ rawArgs }) {
    const positionals = commandPositionals(rawArgs, {
      motion: { type: "boolean" },
      json: { type: "boolean" },
      width: { type: "string" },
      height: { type: "string" },
      "every-click": { type: "boolean" },
      slide: { type: "string" },
      built: { type: "string" },
    });
    if (positionals.length > 1)
      throw new DeckError(
        `Unexpected argument "${positionals[1]}". Pass one deck alias or directory.`,
      );
  },
  async run({ args }) {
    if (args.motion && args["every-click"])
      throw new DeckError("Use --motion without --every-click. Motion includes every click.");
    if (args.json && !args.motion) throw new DeckError("Use --json with --motion.");
    const { deck } = await resolveDeck(args.deck);
    const width = wholeNumber(args.width, "width", 1);
    const height = wholeNumber(args.height, "height", 1);
    const all = await scanSlides(deck);
    const slides = inspectedSlides(all, args.slide);
    if (args.built !== undefined && !existsSync(join(args.built, "index.html")))
      throw new DeckError(
        `No built deck in --built "${args.built}": it has no index.html. Make one with decks build ${shellWord(args.deck)} --out ${shellWord(args.built)}.`,
      );
    const base = args.built === undefined ? "./" : await builtDeckBase(deck, args.built, args.deck);
    const outDir =
      args.built === undefined
        ? await mkdtemp(join(tmpdir(), "decks-inspect-"))
        : resolve(args.built);
    let findingsCount = 0;
    let slidesWithFindings = 0;
    try {
      if (args.built === undefined) await build(deck, { outDir, base, ogImage: false });
      // One preview serves every slide; each slide gets a fresh page.
      const preview = await startPreview(outDir, base);
      try {
        const browser = await launchBrowser();
        try {
          if (args.motion) {
            await inspectMotion(
              browser,
              preview,
              [...steps(all, slides)],
              { width, height },
              args.json ?? false,
            );
            return;
          }
          const totals = await inspectLayout(
            browser,
            preview,
            slides,
            { width, height },
            args["every-click"],
          );
          if (totals.unmeasured > 0)
            console.log(
              `note: contrast not measured for ${totals.unmeasured} ${totals.unmeasured === 1 ? "text" : "texts"}`,
            );
          findingsCount = totals.findings;
          slidesWithFindings = totals.slides;
        } finally {
          await browser.close();
        }
      } finally {
        await preview.close();
      }
    } finally {
      if (args.built === undefined) await rm(outDir, { recursive: true, force: true });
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
