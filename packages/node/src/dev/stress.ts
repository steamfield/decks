/**
 * Runs one slide of a built deck under every stress condition and reports a line per picture. The
 * normal run comes first, and is what the others are compared with.
 */
import { setTimeout as sleep } from "node:timers/promises";
import { type Browser, errors, type Page } from "playwright-core";
import { launchBrowser, openPreviewPage, startPreview } from "./browser";
import { DeckError } from "./errors";
import { liveShot } from "./live-shot";
import { openPixelReader, type PixelReader } from "./pixels";
import { answered, findScene, type SceneKind, sceneShot, watchScene } from "./scene";
import { sceneState, waitForScene } from "./scene-state";
import { type Answer, canvasAnswer, movementNote, slideAnswer } from "./stress-answer";
import { atRest, type Condition, stressConditions } from "./stress-conditions";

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

/** The normal slide without its canvas at one window size, and how much of it changes by itself. */
interface Reference {
  readonly rest: Buffer;
  readonly noise: number;
}

interface NormalRun {
  readonly line: StressLine;
  readonly kind: SceneKind | undefined;
  readonly moving: boolean;
  /** By window size, such as "1280x720". Another size is added when a picture needs it. */
  readonly references: Map<string, Reference>;
}

const NORMAL_SIZE: Viewport = { width: 1280, height: 720 };
const NOISE_MS = 1000;
/** A page whose script never ends may never close. Closing the browser ends it. */
const CLOSE_MS = 5000;

/**
 * Opens a slide under each condition, one after another so that none slows the next, and answers
 * for every picture. A page that fails is a `blank` line, and the rest still run.
 *
 * @param built - The folder of a deck built with the base `./`.
 * @throws {DeckError} When the scene isn't live in the normal run, or Chromium is missing.
 */
export async function stressSlide(
  built: string,
  slide: number,
  click: number,
): Promise<StressLine[]> {
  const server = await startPreview(built, "./");
  try {
    const browser = await launchBrowser();
    try {
      const pixels = await openPixelReader(browser);
      const run = { browser, server, pixels, slide, path: `#/${slide}?clicks=${click}` };
      const normal = await runNormally(run);
      const lines = [normal.line];
      for (const condition of stressConditions())
        lines.push(...(await runCondition(run, normal, condition)));
      return lines;
    } finally {
      await browser.close();
    }
  } finally {
    await server.close();
  }
}

/** @throws {DeckError} When there is no scene, or it doesn't run on this machine. */
async function runNormally(run: Run): Promise<NormalRun> {
  let opened: OpenPage | undefined;
  try {
    opened = await openPreviewPage(run.browser, run.server, run.path, NORMAL_SIZE, watchScene);
    const { page } = opened;
    const picture = await livePicture(run, opened);
    const { kind } = await findScene(page);
    const motion = await measureMotion(page, run.pixels, kind);
    const reference = await takeReference(page, run.pixels, kind);
    return {
      line: { condition: "normal", answer: "live", ...motion, picture, ...takeErrors(opened) },
      kind,
      moving: motion.moving,
      references: new Map([[sizeOf(page), reference]]),
    };
  } catch (cause) {
    if (cause instanceof NothingToStressError) throw cause;
    const why = `The page failed: ${pageFailure(cause)}`;
    throw new NothingToStressError(notRunning(run.slide, why), undefined, undefined, { cause });
  } finally {
    if (opened) await close(opened);
  }
}

/** The slide has no running scene to begin with, so the run ends. */
class NothingToStressError extends DeckError {}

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
  const reported = opened.errors.length ? ` The page reported: ${opened.errors.join("; ")}` : "";
  throw new NothingToStressError(
    shot.answer
      ? `${notRunning(slide, `Slide ${slide} ${shot.reason}.`)} Run decks shot with --live to see it.${reported}`
      : `Slide ${slide} has no canvas, so there is no scene to stress. Use decks shot to look at it.${reported}`,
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
    opened = await openPreviewPage(browser, run.server, run.path, NORMAL_SIZE, condition.prepare);
    const { page } = opened;
    for await (const due of condition.play({ page, pixels: run.pixels, kind: normal.kind })) {
      const look = due === "picture" ? await lookAt(run, normal, opened) : skipped(due.skipped);
      lines.push({ condition: nextName(), ...look, ...takeErrors(opened) });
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

/** Takes the picture, then measures what answers for it. */
async function lookAt(
  run: Run,
  normal: NormalRun,
  opened: OpenPage,
): Promise<Omit<StressLine, "condition" | "uncaught" | "logged">> {
  const { page } = opened;
  const { pixels } = run;
  const { kind } = normal;
  const picture = await answered(page.screenshot());
  const { drawing, lost, crash } = await sceneState(page, pixels, kind);
  const answer = canvasAnswer({ drawing, lost, crash });
  if (answer?.answer === "live") {
    const motion = await measureMotion(page, pixels, kind);
    return { ...answer, ...motion, detail: movementNote(motion.moving, normal.moving), picture };
  }
  if (answer) return { ...answer, picture };

  const rest = await sceneShot(page, "rest", kind);
  const reference = await referenceFor(run, normal, opened);
  const look = {
    drawing,
    covered: await pixels.changed(picture, rest),
    unlikeNormal: await pixels.changed(reference.rest, rest),
    noise: reference.noise,
    isFlat: await pixels.isFlat(await shotWithoutCredit(page, kind)),
  };
  return { ...slideAnswer(look), picture };
}

/** The slide with neither its canvas nor the credit, which is on a slide with nothing else on it. */
async function shotWithoutCredit(page: Page, kind: SceneKind | undefined): Promise<Buffer> {
  const setCredit = (visibility: "hidden" | "") =>
    answered(
      page.evaluate(`document.querySelectorAll('[data-deck-layer="credit"]')
        .forEach((credit) => { credit.style.visibility = "${visibility}"; })`),
    );
  await setCredit("hidden");
  const shot = await sceneShot(page, "rest", kind);
  await setCredit("");
  return shot;
}

/** Counts frames for about a second, and for up to five when they are slow to come. */
const FRAME_RATE = `new Promise((done) => {
  let first;
  let frames = -1;
  setTimeout(() => done(Math.max(0, frames) / 5), 5000);
  requestAnimationFrame(function count(now) {
    first ??= now;
    frames++;
    if (frames >= 2 && now - first >= 1000) done((frames * 1000) / (now - first));
    else requestAnimationFrame(count);
  });
})`;

/**
 * The frame rate, and whether the scene changes. The frames are counted between the two pictures,
 * so that a scene at two frames a second has drawn again before it is said to stand still.
 */
async function measureMotion(page: Page, pixels: PixelReader, kind: SceneKind | undefined) {
  const before = await sceneShot(page, "scene", kind);
  const fps = await answered(page.evaluate<number>(FRAME_RATE));
  const after = await sceneShot(page, "scene", kind);
  return { fps, moving: (await pixels.changed(before, after)) > 0 };
}

async function takeReference(
  page: Page,
  pixels: PixelReader,
  kind: SceneKind | undefined,
): Promise<Reference> {
  const rest = await sceneShot(page, "rest", kind);
  await sleep(NOISE_MS);
  return { rest, noise: await pixels.changed(rest, await sceneShot(page, "rest", kind)) };
}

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
    const reference = await takeReference(opened.page, run.pixels, normal.kind);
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
