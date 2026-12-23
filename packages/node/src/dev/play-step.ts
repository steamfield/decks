/** Plays one navigation step on a paused clock, so film and the motion report see the same motion. */
import { formatHash, parseLocation } from "@react-decks/core";
import { errors, type Page } from "playwright-core";
import { DeckError } from "./errors";

export interface Position {
  readonly slide: number;
  readonly click: number;
}

/** One key press. Forward when `to` comes after `from`, Back when it comes before. */
export interface Step {
  readonly from: Position;
  readonly to: Position;
}

/** What the page shows when `playStep` hands over: the pose before the key, then each moment after it. */
export interface StepMoment {
  readonly phase: "before" | "during";
  /** Milliseconds since the key press. */
  readonly time: number;
  /** The browser is showing snapshots of a slide change. False for a cut or a click. */
  readonly transition: boolean;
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

/** Pauses page time before navigation. */
export async function installStepClock(page: Page): Promise<void> {
  // The clock holds timers and animation frames. These two still come in real time, so a tick
  // waits for them: React renders in message tasks (one for the render, one for its effects),
  // and the browser notifies resize and intersection observers once a frame, newest last.
  await page.addInitScript(`{
    // Kept from before the clock replaces it.
    window.__deckFrame = requestAnimationFrame.bind(window);
    const message = () => new Promise((done) => {
      const { port1, port2 } = new MessageChannel();
      port1.onmessage = () => { port1.close(); done(); };
      port2.postMessage(null);
    });
    const frame = () => new Promise((done) => {
      const observer = new IntersectionObserver(() => { observer.disconnect(); done(); });
      observer.observe(document.documentElement);
    });
    window.__deckCaughtUp = async () => {
      await message(); await message();
      await frame();
      await message(); await message();
    };
  }`);
  await page.clock.install({ time: 0 });
  // Pause at a fixed future point before navigation, as in the motion-clock fixture.
  await page.clock.pauseAt(86_400_000);
  await page.clock.setSystemTime(0);
}

async function animationClock(page: Page, slide: number) {
  return page.evaluateHandle<{
    seek(
      t: number,
      grid: number,
    ): {
      release: boolean;
      end: number;
      probes: string[];
      pending: string[];
      images: boolean;
      settled: boolean;
    };
    restart(): void;
  }>(`(() => {
    const starts = new Map();
    const paused = new Map();
    const born = new Map();
    // An animation runs in real time until it is paused, and on a busy machine it could finish
    // before the next command arrives. A resize observer hears about each frame after its styles
    // are computed and before any time passes, so nothing born in it gets to move.
    const hold = () => {
      for (const a of document.getAnimations()) {
        if (starts.has(a) || born.has(a)) continue;
        if (a.playState === "paused") {
          paused.set(a, a.currentTime);
        } else if (a.playState === "running") {
          a.pause();
          born.set(a, paused.get(a) ?? 0);
          paused.delete(a);
        }
      }
    };
    (function watch() {
      const observer = new ResizeObserver(() => { observer.disconnect(); hold(); });
      observer.observe(document.documentElement);
      window.__deckFrame(watch);
    })();
    let loading = true;
    let failure;
    window.__deck.preload(${slide}).then(
      () => { loading = false; },
      error => { failure = error; }
    );
    let end = 0;
    let quiet;
    return {
      restart() { end = 0; quiet = undefined; },
      seek(t, grid) {
        if (failure) throw failure;
        hold();
        for (const [a, played] of born) starts.set(a, grid - played);
        born.clear();
        const pending = [];
        for (const [a, start] of starts) {
          const duration = a.effect?.getComputedTiming().endTime;
          if (!Number.isFinite(duration)) { a.currentTime = 0; continue; }
          end = Math.max(end, start + duration);
          if (t === grid && t >= start + duration) {
            a.finish();
            starts.delete(a);
          } else {
            a.currentTime = Math.min(duration, Math.max(0, t - start));
            pending.push(a.animationName || a.transitionProperty || a.id || "animation");
          }
        }
        // Listing them computes styles. A transition retargeted next starts from the pose set here,
        // where otherwise that would depend on whether a frame was painted in between.
        document.getAnimations();
        const probes = window.__deck.busy();
        if (loading) probes.push("preloading slides");
        if (t === grid) {
          if (probes.length || pending.length) quiet = undefined;
          else if (!quiet) {
            const ticket = quiet = { done: false };
            window.__deck.settled().then(() => { ticket.done = true; });
          }
        }
        // Images load in real time, so only a slide with no motion left may wait for them.
        const images = !!quiet && !quiet.done && window.__deck.loadingImages().length > 0;
        // Finished snapshots remain enumerable until Chromium commits the next paint.
        const release = document.documentElement.hasAttribute("data-deck-transition") &&
          !Array.from(starts.keys()).some(a => a.effect?.pseudoElement?.startsWith("::view-transition"));
        return { release, end, pending, probes, images, settled: quiet?.done ?? false };
      }
    };
  })()`);
}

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

async function prepare(
  page: Page,
  position: string,
  clock: Awaited<ReturnType<typeof animationClock>>,
) {
  const seek = (time: number) => clock.evaluate((clock, t) => clock.seek(t, t), time);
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
    await clock.evaluate((clock) => clock.restart());
    await settlePredecessor();
  }
  await clock.evaluate((clock) => clock.restart());
  await page.evaluate("document.activeElement?.blur?.(); window.__deckCaughtUp()");
}

async function press(page: Page, name: string, { from, to }: Step) {
  const forward = to.slide > from.slide || (to.slide === from.slide && to.click > from.click);
  const key = forward ? "ArrowRight" : "ArrowLeft";
  await page.keyboard.press(key);
  const url = new URL(page.url());
  const arrived = parseLocation(url.hash, url.search);
  if (arrived.slide !== to.slide || arrived.click !== to.click)
    throw new DeckError(
      `Could not film ${name}: ${key} reached slide ${arrived.slide} click ${arrived.click}.`,
    );
  const transition = await page.evaluate<boolean>(
    'document.documentElement.hasAttribute("data-deck-transition")',
  );
  if (transition) {
    // Chromium takes its snapshots independently of the virtual clock.
    await page.waitForFunction(`!document.documentElement.hasAttribute("data-deck-transition") ||
        document.getAnimations().some(a => a.effect?.pseudoElement?.startsWith("::view-transition"))`);
  }
  return transition;
}

/**
 * Plays `step` on a page opened at `startOf(step)` with `installStepClock`, pausing the page at the
 * pose before the key, at every 60 Hz tick and at each time in `between`, until the deck settles.
 * Returns how long the motion lasted, in milliseconds.
 * @throws {DeckError} If navigation fails, or motion or images outlast their limit.
 */
export async function* playStep(
  page: Page,
  step: Step,
  between: readonly number[] = [],
): AsyncGenerator<StepMoment, number> {
  const name = `slide ${step.to.slide} click ${step.to.click}`;
  const clock = await animationClock(page, step.to.slide);
  // Otherwise the tick a render or an observer's CSS transition lands on depends on how busy the
  // machine is.
  const seek = async (time: number, grid = time) => {
    await page.evaluate("window.__deckCaughtUp()");
    return clock.evaluate((clock, { time, grid }) => clock.seek(time, grid), { time, grid });
  };
  try {
    await prepare(page, name, clock);
    yield { phase: "before", time: 0, transition: false };
    const transition = await press(page, name, step);
    let index = 0;
    let span = 0;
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
        await page.waitForFunction(
          '!document.documentElement.hasAttribute("data-deck-transition")',
        );
        state = await seek(t);
      }
      span = Math.max(span, Math.ceil(state.end), previouslyBusy ? t : 0);
      previouslyBusy = state.probes.length > 0;
      yield { phase: "during", time: t, transition };
      checkDeadline(name, t, [...state.probes, ...state.pending]);
      if (state.settled) return span;
      if (state.images) await waitForImages(page, name);
    }
  } finally {
    await clock.dispose();
  }
}
