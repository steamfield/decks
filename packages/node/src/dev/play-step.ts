/** Plays one navigation step on a paused clock, so film and the motion report see the same motion. */
import { formatHash, parseLocation } from "@react-decks/core";
import { errors, type Page } from "playwright-core";
import { DeckError } from "./errors";
import { catchUp, type StepClock, stepClock } from "./step-clock";

export interface Position {
  readonly slide: number;
  readonly click: number;
}

/** One key press. Forward when `to` comes after `from`, Back when it comes before. */
export interface Step {
  readonly from: Position;
  readonly to: Position;
}

/** What the page shows when a player hands over: the pose before the key, then each moment after it. */
export interface StepMoment {
  readonly phase: "before" | "during";
  /** Milliseconds since the key press. */
  readonly time: number;
  /** The kind of change started by the key. Cuts and ordinary clicks use "none". */
  readonly transition: "none" | "snapshot" | "live";
}

/** The URL hash that opens the deck where a step starts. */
export function startOf({ from }: Step): string {
  return formatHash({ view: "play", ...from });
}

const limit = 10_000;
const imageTimeout = 30_000;
// The paused clock runs animation frames on multiples of 16 ms.
const frame = 16;
// gsap puts an idle ticker to sleep within 120 frames.
const tickerSleep = 132 * frame;

function checkDeadline(position: string, time: number, busy: string[]) {
  // An effect ending on the limit is allowed the two quiet frames that certify it.
  if ((time >= limit && busy.length) || time > limit + 34)
    throw new DeckError(
      `${position} did not settle within 10 s of motion; still busy: ${busy.join(", ") || "settled() has not resolved"}`,
    );
}

/** Holds the paused clock while images load, so a slow request adds no time to the film. */
async function waitForImages(page: Page, position: string) {
  try {
    await page.waitForFunction("!window.__deck.loadingImages().length", undefined, {
      timeout: imageTimeout,
    });
  } catch (cause) {
    if (!(cause instanceof errors.TimeoutError)) throw cause;
    const images = await page.evaluate<string[]>("window.__deck.loadingImages()");
    throw new DeckError(
      `${position} is still loading images after ${imageTimeout / 1000} s: ${images.join(", ")}`,
      undefined,
      undefined,
      { cause },
    );
  }
}

async function prepare(page: Page, position: string, clock: StepClock, advanced: () => void) {
  const seek = (time: number) => {
    advanced();
    return clock.seek(time);
  };
  let preroll = Math.round(await page.evaluate<number>("performance.now()"));
  const settlePredecessor = async () => {
    for (;;) {
      const state = await seek(preroll);
      if (state.settled) return;
      if (state.images) await waitForImages(page, position);
      checkDeadline(position, preroll, [...state.probes, ...state.pending]);
      // Stopping on a frame boundary gives every pass the same phase at the key press.
      const next = frame - (preroll % frame);
      await page.clock.runFor(next);
      preroll += next;
    }
  };
  await settlePredecessor();
  // Suspense can settle on different frames. Advance both pages to the same
  // clock origin so gsap's idle ticker has gone to sleep before the keypress.
  if (preroll < limit) {
    // Nothing is moving, so skip most of the wait: a live background would paint every frame of it.
    if (preroll < limit - tickerSleep) {
      await page.clock.fastForward(limit - tickerSleep - preroll);
      preroll = limit - tickerSleep;
    }
    while (preroll < limit) {
      const chunk = Math.min(250, limit - preroll);
      await page.clock.runFor(chunk);
      preroll += chunk;
      await seek(preroll);
    }
    await clock.restart();
    await settlePredecessor();
  }
  await clock.restart();
  await page.evaluate("document.activeElement?.blur?.()");
  await catchUp(page);
}

/**
 * Presses the key for a step and returns the transition it started.
 * @throws {DeckError} When the key reaches another position.
 */
export async function press(page: Page, name: string, { from, to }: Step) {
  const forward = to.slide > from.slide || (to.slide === from.slide && to.click > from.click);
  const key = forward ? "ArrowRight" : "ArrowLeft";
  await page.keyboard.press(key);
  // Asked of the page: page.url() is a copy that an event updates, sometimes after press() returns.
  const url = new URL(await page.evaluate<string>("location.href"));
  const arrived = parseLocation(url.hash, url.search);
  if (arrived.slide !== to.slide || arrived.click !== to.click)
    throw new DeckError(
      `Could not film ${name}: ${key} reached slide ${arrived.slide} click ${arrived.click}.`,
    );
  const transition = await page.evaluate<StepMoment["transition"]>(
    'document.documentElement.hasAttribute("data-deck-live") ? "live" : document.documentElement.hasAttribute("data-deck-transition") ? "snapshot" : "none"',
  );
  if (transition === "snapshot") {
    // Chromium takes its snapshots independently of the virtual clock.
    await page.waitForFunction(`!document.documentElement.hasAttribute("data-deck-transition") ||
        document.getAnimations().some(a => a.effect?.pseudoElement?.startsWith("::view-transition"))`);
  }
  return transition;
}

/** Steps the page through its motion from time 0, one 60 Hz tick at a time, until it settles. */
async function* playOn(
  page: Page,
  name: string,
  clock: StepClock,
  advanced: () => void,
  transition: StepMoment["transition"] = "none",
  between: readonly number[] = [],
): AsyncGenerator<StepMoment, number> {
  const seek = async (time: number, grid = time) => {
    advanced();
    await catchUp(page);
    return clock.seek(time, grid);
  };
  let index = 0;
  let busyUntil = 0;
  let t = 0;
  let previouslyBusy = false;
  for (let tick = 0; ; tick++) {
    const grid = Math.round((tick * 1000) / 60);
    // A sample between ticks can paint an effect, but cannot move its birth
    // earlier than the tick at which the measurement pass would discover it.
    for (let next = between[index]; next !== undefined && next <= grid; next = between[++index]) {
      if (next === grid) continue;
      await page.clock.runFor(next - t);
      t = next;
      await seek(t, grid);
      yield { phase: "during", time: t, transition };
    }
    if (grid > t) await page.clock.runFor(grid - t);
    t = grid;
    let state = await seek(t);
    if (state.release) {
      await page.waitForFunction('!document.documentElement.hasAttribute("data-deck-transition")');
      state = await seek(t);
    }
    if (previouslyBusy) busyUntil = t;
    previouslyBusy = state.probes.length > 0;
    yield { phase: "during", time: t, transition };
    checkDeadline(name, t, [...state.probes, ...state.pending]);
    if (state.settled) return Math.max(busyUntil, Math.ceil(state.end));
    if (state.images) await waitForImages(page, name);
  }
}

/**
 * Plays `step` on a page opened at `startOf(step)` with `installStepClock`, pausing the page at the
 * pose before the key, at every 60 Hz tick and at each time in `between`, until the deck settles.
 * Calls `advanced` whenever the page has moved on, which includes the wait before the key.
 * Returns how long the motion lasted, in milliseconds.
 * @throws {DeckError} If navigation fails, or motion or images outlast their limit.
 */
export async function* playStep(
  page: Page,
  step: Step,
  between: readonly number[] = [],
  advanced: () => void = () => {},
): AsyncGenerator<StepMoment, number> {
  const name = `slide ${step.to.slide} click ${step.to.click}`;
  const clock = await stepClock(page, step.to.slide);
  try {
    await prepare(page, name, clock, advanced);
    yield { phase: "before", time: 0, transition: "none" };
    const transition = await press(page, name, step);
    return yield* playOn(page, name, clock, advanced, transition, between);
  } finally {
    await clock.dispose();
  }
}

/**
 * Plays slide 1's own opening, which no key press starts, on a page opened there with
 * `installStepClock`. Hands over and returns as `playStep` does, without a pose before.
 * @throws {DeckError} If the slide does not load, or motion or images outlast their limit.
 */
export async function* playOpening(
  page: Page,
  advanced: () => void = () => {},
): AsyncGenerator<StepMoment, number> {
  const clock = await stepClock(page, 1);
  try {
    // Its code loads in real time, so that is not part of the opening.
    await page.evaluate("window.__deck.preload(1)");
    for (let i = 0; await page.evaluate('window.__deck.busy().includes("slide load")'); i++) {
      if (i >= 600) throw new DeckError("Slide 1 did not load. Check its module and imports.");
      advanced();
      await page.clock.runFor(frame);
    }
    return yield* playOn(page, "slide 1 arrival", clock, advanced);
  } finally {
    await clock.dispose();
  }
}
