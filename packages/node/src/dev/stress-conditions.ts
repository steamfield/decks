/**
 * The conditions `decks stress` opens a slide under: what each one does to the page, and when there
 * is something to look at. Measuring the slide is left to `stress.ts`.
 */
import { setTimeout as sleep } from "node:timers/promises";
import { parseLocation } from "@react-decks/core";
import type { Page, Route } from "playwright-core";
import { DeckError } from "./errors";
import type { PixelReader } from "./pixels";
import { type Step, startOf } from "./play-step";
import { answered, findScene, loseContexts, type SceneKind, sceneShot, watchScene } from "./scene";
import { settle, waitForScene } from "./scene-state";

/** The slide, open on a page of its own, and what the normal run found its scene to be. */
export interface OpenSlide {
  readonly page: Page;
  readonly pixels: PixelReader;
  readonly kind: SceneKind | undefined;
}

/**
 * Said when a picture is due: take it now, or skip it because the condition had no effect. `emptied`
 * is a picture too, of a canvas that was seen empty in the first frame after the window changed size.
 */
export type Due = "pressed" | "picture" | "emptied" | { readonly skipped: string };

/** How to open a page and when to inspect it. */
export interface Condition {
  readonly start?: string | undefined;
  /** The name of each picture, in the order they fall due. */
  readonly pictures: readonly string[];
  readonly renderer: "gpu" | "cpu";
  /** Why the condition can't be applied to a scene of this kind, or undefined when it can. */
  skips(kind: SceneKind | undefined): string | undefined;
  /** Prepares the page before it loads. */
  prepare(page: Page): Promise<void>;
  /** Takes the loaded slide through the condition, and yields once for each picture. */
  play(slide: OpenSlide): AsyncGenerator<Due>;
}

const HIDDEN_WHILE_OPENING_MS = 5000;
const HIDDEN_AGAIN_MS = 1000;
const LOADING_MS = 4000;
/** A deck may take this long to decide that the machine is too slow for its scene. */
const SLOW_MACHINE_MS = 3000;
/** The least time a still needs to fade in. */
const FADE_MS = 1000;
const SETTLE_MS = 5000;

const OUT_OF_REACH = "the scene draws in a worker, whose context is out of reach";

const never = () => undefined;
const drawn = ({ page, pixels, kind }: OpenSlide) => waitForScene(page, pixels, kind);

/** Waits until whatever took the scene's place has faded in. A slide may stay busy for good. */
export async function atRest(page: Page, limit = SETTLE_MS): Promise<void> {
  await Promise.all([settle(page, limit), sleep(FADE_MS)]);
}

/**
 * Makes the page believe its window is hidden, and keeps its animation frames back. It comes back
 * on the page's own timer the first time, because Playwright's waits poll on animation frames and
 * the page would never count as open.
 */
const HIDEABLE = `if (window === top) {
  const frame = requestAnimationFrame.bind(window);
  const cancel = cancelAnimationFrame.bind(window);
  const waiting = new Map(); // each callback asked for, and the browser's number for it when shown
  let hidden = true;
  let last = 0;
  const schedule = (id, callback) => waiting.set(id, {
    callback,
    frame: hidden ? undefined : frame((now) => { waiting.delete(id); callback(now); }),
  });
  window.requestAnimationFrame = (callback) => { schedule(++last, callback); return last; };
  window.cancelAnimationFrame = (id) => { cancel(waiting.get(id)?.frame); waiting.delete(id); };
  Object.defineProperty(document, "hidden", { get: () => hidden });
  Object.defineProperty(document, "visibilityState", { get: () => (hidden ? "hidden" : "visible") });
  window.__deckHide = (hide) => {
    hidden = hide;
    for (const [id, { callback, frame }] of [...waiting]) {
      cancel(frame);
      schedule(id, callback);
    }
    document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
  };
  addEventListener("load", () => setTimeout(() => __deckHide(false), ${HIDDEN_WHILE_OPENING_MS}));
}`;

const PRESS_SETTLE_MS = 12_000;
const QUICK_MS = 200;

/** @throws {DeckError} When the keys leave the deck at another position. */
async function pressTo(slide: OpenSlide, { to }: Step, keys: string[]) {
  const { page } = slide;
  for (const [index, key] of keys.entries()) {
    if (index) await sleep(QUICK_MS);
    await answered(page.keyboard.press(key));
  }
  // A scene that opens on arrival says nothing until it has drawn.
  await drawn(slide);
  await atRest(page, PRESS_SETTLE_MS);
  const url = new URL(await answered(page.evaluate<string>("location.href")));
  const arrived = parseLocation(url.hash, url.search);
  if (arrived.slide !== to.slide || arrived.click !== to.click)
    throw new DeckError(
      `Expected slide ${to.slide} click ${to.click}, but the keys reached slide ${arrived.slide} click ${arrived.click}.`,
    );
}

function pressing(step: Step | undefined): Condition {
  return {
    pictures: ["after a press", "after quick presses"],
    renderer: "gpu",
    start: step && startOf(step),
    skips: () => (step ? undefined : "nothing comes before the first slide"),
    prepare: (page) => watchScene(page),
    async *play(slide) {
      if (!step) return;
      const { page, pixels } = slide;
      await answered(page.waitForFunction(MOUNTED));
      const scene = await findScene(page);
      if (scene.kind || scene.asked) await waitForScene(page, pixels);
      await atRest(page, PRESS_SETTLE_MS);
      await pressTo(slide, step, ["ArrowRight"]);
      yield "pressed";
      await pressTo(
        slide,
        step,
        step.to.click >= 2
          ? ["ArrowLeft", "ArrowLeft", "ArrowRight", "ArrowRight"]
          : ["ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight"],
      );
      yield "pressed";
    },
  };
}

const hiddenThenShown: Condition = {
  pictures: ["hidden, then shown"],
  renderer: "gpu",
  skips: never,
  async prepare(page) {
    await watchScene(page);
    await page.addInitScript(HIDEABLE);
  },
  async *play(slide) {
    const { page } = slide;
    await answered(page.waitForFunction("!document.hidden", undefined, { polling: 100 }));
    // The first time catches a scene that gave up while hidden, this one a scene that stops.
    if ((await drawn(slide)).drawing === "picture") {
      await answered(page.evaluate("__deckHide(true)"));
      await sleep(HIDDEN_AGAIN_MS);
      await answered(page.evaluate("__deckHide(false)"));
    }
    await atRest(page);
    yield "picture";
  },
};

/**
 * Whether the active slide is in the page. The credit comes with the slide, and is all there is of
 * one that shows nothing until its code arrives. The deck's other layers are there before it.
 */
const MOUNTED = `!!document.querySelector(
  '[data-deck-active] > :is(:not([data-deck-layer]), [data-deck-layer="credit"])')`;

/** What a bad network keeps back. Images, fonts and styles come through, so a still can load. */
const HELD_TYPES = new Set(["script", "fetch", "xhr"]);

/** A page that was closed or left while it was asked about a request took the request with it. */
const isPageGone = (cause: unknown) =>
  cause instanceof Error && /has been closed|crashed|context was destroyed/.test(cause.message);

function slowLoad(): Condition {
  const held: Route[] = [];
  let holding = true;

  async function holdOrPass(page: Page, route: Route) {
    try {
      const holds =
        holding &&
        HELD_TYPES.has(route.request().resourceType()) &&
        (await page.evaluate<boolean>(MOUNTED));
      // The page was let go if `holding` changed while it was asked.
      if (holds && holding) held.push(route);
      else await route.continue();
    } catch (cause) {
      if (!isPageGone(cause)) throw cause;
    }
  }

  return {
    pictures: ["slow load, still loading", "slow load, loaded"],
    renderer: "gpu",
    skips: never,
    async prepare(page) {
      await watchScene(page);
      await page.route("**/*", (route) => holdOrPass(page, route));
    },
    async *play(slide) {
      await answered(slide.page.waitForFunction(MOUNTED));
      await sleep(LOADING_MS);
      yield "picture";
      holding = false;
      await Promise.all(held.map((route) => route.continue()));
      await drawn(slide);
      await atRest(slide.page);
      yield "picture";
    },
  };
}

const onTheCpu: Condition = {
  pictures: ["on the CPU"],
  renderer: "cpu",
  skips: never,
  prepare: (page) => watchScene(page),
  async *play(slide) {
    if ((await drawn(slide)).drawing === "picture") await sleep(SLOW_MACHINE_MS);
    await atRest(slide.page);
    yield "picture";
  },
};

const withoutWebGL: Condition = {
  pictures: ["no WebGL"],
  renderer: "gpu",
  skips(kind) {
    if (kind === "2d") return "a 2D canvas doesn't need WebGL";
    if (kind === "worker") return OUT_OF_REACH;
    return undefined;
  },
  prepare: (page) => watchScene(page, false),
  async *play({ page }) {
    await atRest(page);
    yield "picture";
  },
};

const contextLost: Condition = {
  pictures: ["context lost"],
  renderer: "gpu",
  skips(kind) {
    if (kind === "2d") return "a 2D canvas has no WebGL context to lose";
    if (kind === "webgpu") return "a WebGPU canvas has no WebGL context to lose";
    if (kind === "worker") return OUT_OF_REACH;
    return undefined;
  },
  prepare: (page) => watchScene(page),
  async *play(slide) {
    await drawn(slide);
    if (!(await loseContexts(slide.page))) {
      yield { skipped: "the page had no WebGL context that could be taken away" };
      return;
    }
    await atRest(slide.page);
    yield "picture";
  },
};

const SIZES = [
  { width: 1920, height: 1080 },
  { width: 1024, height: 768 },
  { width: 390, height: 844 },
] as const;

/**
 * Whether the canvas is empty in the first picture at a new size, and puts the old size back. The
 * canvas has to be alone on the page before the size changes, because it is only empty for a frame.
 */
async function isEmptied(
  { page, pixels, kind }: OpenSlide,
  size: { width: number; height: number },
) {
  const before = page.viewportSize();
  const shot = await sceneShot(page, "scene", kind, () => page.setViewportSize(size));
  const { boxes } = await findScene(page, kind);
  const drawing = boxes.length ? await pixels.drawing(shot, boxes) : "nothing";
  if (before) await answered(page.setViewportSize(before));
  await drawn({ page, pixels, kind });
  return drawing !== "picture";
}

const resized: Condition = {
  pictures: SIZES.map(({ width, height }) => `${width}x${height}`).flatMap((size) => [
    `${size}, at once`,
    size,
  ]),
  renderer: "gpu",
  skips: never,
  prepare: (page) => watchScene(page),
  async *play(slide) {
    await drawn(slide);
    for (const size of SIZES) {
      const empty = await isEmptied(slide, size);
      await answered(slide.page.setViewportSize(size));
      yield empty ? "emptied" : "picture";
      await atRest(slide.page);
      yield "picture";
    }
  },
};

/** Every condition but the normal run, in the order they are reported. New for each click. */
export const stressConditions = (step: Step | undefined) =>
  [
    pressing(step),
    hiddenThenShown,
    slowLoad(),
    onTheCpu,
    withoutWebGL,
    contextLost,
    resized,
  ] as const;
