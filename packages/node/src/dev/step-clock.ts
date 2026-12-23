/** Virtual time for a page: nothing on it moves until the clock is told what time it is. */
import type { JSHandle, Page } from "playwright-core";

/** The page after a `seek`. */
interface ClockState {
  /** Every snapshot animation of a slide change is over, but the browser has yet to drop them. */
  release: boolean;
  /** When the last animation seen so far ends, in milliseconds. */
  end: number;
  /** What the deck and the animations still wait for. */
  probes: string[];
  pending: string[];
  /** Nothing moves and an image is still loading. */
  images: boolean;
  settled: boolean;
}

/** Shows the page at a time, and says what it is still doing. */
export interface StepClock {
  /** Effects born since the last call count as born at `grid`. */
  seek(time: number, grid?: number): Promise<ClockState>;
  /** Forgets the motion seen so far, to measure what comes next on its own. */
  restart(): Promise<void>;
  dispose(): Promise<void>;
}

/** Pauses page time. Call it before navigation. */
export async function installStepClock(page: Page): Promise<void> {
  // Registered before the clock, so it keeps the browser's own animation frames.
  await page.addInitScript(`if (window === top) {
    const nextFrame = requestAnimationFrame.bind(window);

    // Timers and animation frames wait for the clock. These two still come in real time: React
    // renders in message tasks (one for the render, one for its effects), and the browser
    // notifies resize and intersection observers once a frame, newest last.
    const message = () => new Promise((done) => {
      const { port1, port2 } = new MessageChannel();
      port1.onmessage = () => { port1.close(); done(); };
      port2.postMessage(null);
    });
    const frame = () => new Promise((done) => {
      const observer = new IntersectionObserver(() => { observer.disconnect(); done(); });
      observer.observe(document.documentElement);
    });

    const rendered = async () => {
      await message(); await message();
      await frame();
      await message(); await message();
    };

    // An animation runs in real time until it is paused, and on a busy machine it could finish
    // before the next command arrives. A resize observer hears about each frame after its styles
    // are computed and before any time passes, so nothing born in it gets to move.
    const held = new Map(); // each running animation: its speed, and where and when it took it up
    const positions = new WeakMap(); // where each animation last stood, so a replay carries on
    const lengthOf = (a) => a.effect?.getComputedTiming().endTime;
    const hold = () => {
      for (const a of document.getAnimations()) {
        if (a.playState === "paused" && !held.has(a)) positions.set(a, a.currentTime);
        // One held already is running again only because the page replayed or reversed it.
        if (a.playState !== "running") continue;
        a.pause();
        // Until a time is set, a reversed animation still reports its old direction.
        a.currentTime = a.currentTime;
        const [first, last] = a.playbackRate < 0 ? [lengthOf(a), 0] : [0, lengthOf(a)];
        const position = positions.get(a) ?? first;
        held.set(a, { from: position === last ? first : position });
      }
    };
    nextFrame(function watch() {
      const observer = new ResizeObserver(() => { observer.disconnect(); hold(); });
      observer.observe(document.documentElement);
      nextFrame(watch);
    });

    window.__deckClock = {
      held, positions, lengthOf, hold,
      caughtUp: async () => {
        await rendered();
        // A font file arrives in real time too. Text that changes face partway is not motion.
        while (document.fonts.status === "loading") {
          await document.fonts.ready;
          await rendered();
        }
      },
    };
  }`);
  await page.clock.install({ time: 0 });
  // Pause at a fixed future point before navigation, as in the motion-clock fixture.
  await page.clock.pauseAt(86_400_000);
  await page.clock.setSystemTime(0);
}

/** Takes over the animations of a page opened with `installStepClock`, on its way to `slide`. */
export async function stepClock(page: Page, slide: number): Promise<StepClock> {
  const handle: JSHandle<{
    seek(time: number, grid: number): ClockState;
    restart(): void;
  }> = await page.evaluateHandle(`(() => {
    const { held, positions, lengthOf, hold } = window.__deckClock;
    let loading = true;
    let failure;
    window.__deck.preload(${slide}).then(
      () => { loading = false; },
      error => { failure = error; }
    );
    let over = 0; // when the last animation to stop did so
    let quiet;

    /** Where an animation stands at \`t\`, somewhere between its start and its end. */
    function standing({ from, start, rate }, length, t) {
      const position = from + rate * Math.max(0, t - start);
      return Math.min(length, Math.max(0, position));
    }

    /** Moves every held animation to \`t\`. Returns the names of those still going. */
    function move(t, grid) {
      const pending = [];
      let end = over;
      for (const [a, state] of held) {
        if (a.playState === "idle") {
          // The page cancelled it, and setting a time would bring it back.
          held.delete(a);
          positions.delete(a);
          if (Number.isFinite(lengthOf(a))) over = Math.max(over, grid);
          continue;
        }
        const length = lengthOf(a);
        const rate = a.playbackRate;
        // The first look, or a new speed: it goes on from where it stands at this tick.
        if (state.rate !== rate) {
          if (state.rate) state.from = standing(state, length, grid);
          state.start = grid;
          state.rate = rate;
        }
        if (!Number.isFinite(length) || !rate) { a.currentTime = state.from; continue; }
        const left = (rate < 0 ? state.from : length - state.from) / Math.abs(rate);
        end = Math.max(end, state.start + left);
        if (t === grid && t >= state.start + left) {
          a.finish();
          held.delete(a);
          positions.set(a, rate < 0 ? 0 : length);
          over = Math.max(over, state.start + left);
        } else {
          a.currentTime = standing(state, length, t);
          positions.set(a, a.currentTime);
          pending.push(a.animationName || a.transitionProperty || a.id || "animation");
        }
      }
      return { pending, end: Math.max(end, over) };
    }

    return {
      restart() { over = 0; quiet = undefined; },
      seek(t, grid) {
        if (failure) throw failure;
        hold();
        const { pending, end } = move(t, grid);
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
        const release = !document.documentElement.hasAttribute("data-deck-live") && document.documentElement.hasAttribute("data-deck-transition") &&
          !Array.from(held.keys()).some(a => a.effect?.pseudoElement?.startsWith("::view-transition"));
        return { release, end, pending, probes, images, settled: quiet?.done ?? false };
      }
    };
  })()`);
  return {
    seek: (time, grid = time) =>
      handle.evaluate((clock, { time, grid }) => clock.seek(time, grid), { time, grid }),
    restart: () => handle.evaluate((clock) => clock.restart()),
    dispose: () => handle.dispose(),
  };
}

/**
 * Waits for the renders, observer callbacks and fonts that still come in real time. Otherwise the
 * tick they land on depends on how busy the machine is.
 */
export async function catchUp(page: Page): Promise<void> {
  await page.evaluate("window.__deckClock.caughtUp()");
}
