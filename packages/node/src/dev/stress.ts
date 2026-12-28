/**
 * Runs one slide of a built deck under every stress condition and gives a line per picture. The
 * normal run comes first, and is what the others are compared with.
 */
import { setTimeout as sleep } from "node:timers/promises";
import { type Browser, errors, type Page } from "playwright-core";
import { launchBrowser, openPreviewPage, pageReport, startPreview } from "./browser";
import { DeckError } from "./errors";
import { filmPlan } from "./film-plan";
import { liveShot } from "./live-shot";
import { openPixelReader, type PixelReader } from "./pixels";
import { answered, findScene, type SceneKind, watchScene } from "./scene";
import { waitForScene } from "./scene-state";
import type { Answer } from "./stress-answer";
import { atRest, type Condition, stressConditions } from "./stress-conditions";
import {
  lookAt,
  measureMotion,
  type NormalPicture,
  type Reference,
  takeReference,
} from "./stress-look";

/** One picture of the slide under one condition, and what it shows. */
export interface StressLine {
  readonly condition: string;
  readonly answer: Answer["answer"] | "skipped";
  readonly detail?: string | undefined;
  /** Frames a second, for a live scene. */
  readonly fps?: number;
  /** Whether a live scene changed over about a second. */
  readonly moving?: boolean;
  /** The whole slide. Missing when it was skipped or the page failed. */
  readonly picture?: Buffer;
  /** Errors on the page that nothing caught. */
  readonly uncaught: string[];
  /** Errors written to the console. */
  readonly logged: string[];
}

type Viewport = { width: number; height: number };
type OpenPage = Awaited<ReturnType<typeof openPreviewPage>>;

/** What every page of one stress run shares. */
interface Run {
  readonly browser: Browser;
  readonly server: Awaited<ReturnType<typeof startPreview>>;
  readonly pixels: PixelReader;
  readonly slide: number;
  readonly path: string;
}

interface NormalRun {
  readonly opened: OpenPage;
  readonly line: StressLine;
  readonly baseline: NormalPicture;
  readonly kind: SceneKind | undefined;
  /** By window size, such as "1280x720". Another size is added when a picture needs it. */
  readonly references: Map<string, Reference>;
}

const NORMAL_SIZE: Viewport = { width: 1280, height: 720 };
/** A page whose script never ends may never close. Closing the browser ends it. */
const CLOSE_MS = 5000;

/**
 * Opens a slide under each condition, one after another so that none slows the next, and answers
 * for every picture as soon as it is taken. A page that fails is a `blank` line, and the rest still run.
 *
 * @param built - The folder of a deck built with the base `./`.
 * @param clicks - Last click of each slide in deck order.
 * @throws {NoCanvasError} When the slide has no canvas.
 * @throws {DeckError} When the step is unreachable, the normal scene fails, or Chromium is missing.
 */
export async function* stressSlide(
  built: string,
  slide: number,
  click: number,
  clicks: number[],
): AsyncGenerator<StressLine, void, undefined> {
  const step =
    slide === 1 && !click
      ? undefined
      : filmPlan(clicks, slide, click, false, false, false).jobs[0]?.step;
  const server = await startPreview(built, "./");
  try {
    const browser = await launchBrowser();
    try {
      const pixels = await openPixelReader(browser);
      const run = { browser, server, pixels, slide, path: `#/${slide}?clicks=${click}` };
      const normal = await runNormally(run);
      yield normal.line;
      const [presses, ...rest] = stressConditions(step);
      yield* await runCondition(run, normal, presses);
      await close(normal.opened);
      for (const condition of rest) yield* await runCondition(run, normal, condition);
    } finally {
      await browser.close();
    }
  } finally {
    await server.close();
  }
}

/** @throws {DeckError} When there is no scene, or it doesn't run on this machine. */
async function runNormally(run: Run): Promise<NormalRun> {
  try {
    const opened = await openPreviewPage(
      run.browser,
      run.server,
      run.path,
      NORMAL_SIZE,
      watchScene,
    );
    const { page } = opened;
    const picture = await livePicture(run, opened);
    const { kind, buffer } = await findScene(page);
    const shown = { page, pixels: run.pixels, kind };
    const motion = await measureMotion(shown);
    const second = await answered(page.screenshot());
    const reference = await takeReference(shown);
    return {
      line: { condition: "normal", answer: "live", ...motion, picture, ...takeErrors(opened) },
      kind,
      opened,
      baseline: { page, pictures: [picture, second], buffer, moving: motion.moving },
      references: new Map([[sizeOf(page), reference]]),
    };
  } catch (cause) {
    if (cause instanceof NothingToStressError) throw cause;
    const why = `The page failed: ${pageFailure(cause)}`;
    throw new NothingToStressError(notRunning(run.slide, why), undefined, undefined, { cause });
  }
}

/** The slide has no running scene to begin with, so the run ends. */
class NothingToStressError extends DeckError {}
/** The slide has no canvas at this click. */
export class NoCanvasError extends NothingToStressError {}

const notRunning = (slide: number, why: string) =>
  `The scene on slide ${slide} doesn't run on this machine, so there is nothing to compare with. ${why}`;

/** @throws {NothingToStressError} When the slide has no canvas, or its canvas isn't drawing. */
async function livePicture({ pixels, slide }: Run, opened: OpenPage): Promise<Buffer> {
  let shot = await liveShot(opened.page, pixels);
  if (shot.answer === "live") {
    // Once more at rest, because a deck may still give the scene up for its still.
    await atRest(opened.page);
    shot = await liveShot(opened.page, pixels);
  }
  if (shot.answer === "live") return shot.picture;
  const reported = pageReport(opened);
  if (!shot.answer)
    throw new NoCanvasError(
      `Slide ${slide} has no canvas, so there is no scene to stress. Use decks shot to look at it.${reported}`,
    );
  throw new NothingToStressError(
    `${notRunning(slide, `Slide ${slide} ${shot.reason}.`)} Run decks shot with --live to see it.${reported}`,
  );
}

/** One line for each of the condition's pictures, whatever happens to the page. */
async function runCondition(
  run: Run,
  normal: NormalRun,
  condition: Condition,
): Promise<StressLine[]> {
  const { pictures, renderer } = condition;
  const reason = condition.skips(normal.kind);
  if (reason) return pictures.map((name) => skippedLine(name, reason));

  const browser = renderer === "cpu" ? await launchBrowser("cpu") : run.browser;
  const lines: StressLine[] = [];
  const nextName = () => pictures[lines.length] ?? "";
  let opened: OpenPage | undefined;
  try {
    opened = await openPreviewPage(
      browser,
      run.server,
      condition.start ?? run.path,
      NORMAL_SIZE,
      condition.prepare,
    );
    const { page } = opened;
    const shown = { page, pixels: run.pixels, kind: normal.kind };
    const asking = opened;
    for await (const due of condition.play(shown)) {
      const line =
        typeof due === "object"
          ? skipped(due.skipped)
          : await lookAt(shown, due, normal.baseline, () => referenceFor(run, normal, asking));
      lines.push({ condition: nextName(), ...line, ...takeErrors(opened) });
    }
  } catch (cause) {
    const detail = pageFailure(cause);
    lines.push({ condition: nextName(), answer: "blank", detail, ...takeErrors(opened) });
  } finally {
    if (opened) await close(opened);
    if (browser !== run.browser) await browser.close();
  }
  const missed = pictures.slice(lines.length);
  return [...lines, ...missed.map((name) => skippedLine(name, "the page had already failed"))];
}

const skipped = (detail: string) => ({ answer: "skipped", detail }) as const;

const skippedLine = (condition: string, detail: string): StressLine => ({
  condition,
  ...skipped(detail),
  uncaught: [],
  logged: [],
});

const sizeOf = (page: Page) => {
  const { width, height } = page.viewportSize() ?? NORMAL_SIZE;
  return `${width}x${height}`;
};

/** The normal slide at the size of an open page, opened for it unless an earlier picture did. */
async function referenceFor(run: Run, normal: NormalRun, asking: OpenPage): Promise<Reference> {
  const size = sizeOf(asking.page);
  const known = normal.references.get(size);
  if (known) return known;
  const viewport = asking.page.viewportSize() ?? NORMAL_SIZE;
  const opened = await openPreviewPage(run.browser, run.server, run.path, viewport, watchScene);
  try {
    await waitForScene(opened.page, run.pixels, normal.kind);
    await atRest(opened.page);
    const reference = await takeReference({
      page: opened.page,
      pixels: run.pixels,
      kind: normal.kind,
    });
    normal.references.set(size, reference);
    // This page has no line of its own, so its errors go under the picture that needed it.
    asking.uncaught.push(...opened.uncaught);
    asking.errors.push(...opened.errors);
    return reference;
  } finally {
    await close(opened);
  }
}

/** The page's errors since the last picture, each reported once. */
function takeErrors(opened: OpenPage | undefined): Pick<StressLine, "uncaught" | "logged"> {
  if (!opened) return { uncaught: [], logged: [] };
  const uncaught = opened.uncaught.splice(0);
  const logged = opened.errors.splice(0).filter((message) => !uncaught.includes(message));
  return { uncaught, logged };
}

/**
 * What went wrong with a page, in words for its line.
 * @throws The error itself when it isn't the page's.
 */
function pageFailure(cause: unknown): string {
  // Opening a page wraps the error that stopped the deck from starting, and names a temporary folder.
  if (cause instanceof DeckError)
    return cause.cause instanceof Error
      ? `the deck did not start: ${cause.cause.message}`
      : cause.message;
  if (cause instanceof errors.TimeoutError) return "the page did not finish loading";
  if (cause instanceof Error && cause.message.includes("crashed")) return "the page crashed";
  throw cause;
}

async function close(opened: OpenPage) {
  await Promise.race([opened.close(), sleep(CLOSE_MS, undefined, { ref: false })]);
}
