/** Chooses how many pixels a live canvas draws, from how long its frames take. */

/** More than this is not visibly sharper once a projector is done with it. */
const MOST_PIXELS = 2560 * 1440;
const FEWEST_PIXELS = 1280 * 720;
/** What is left of the pixels when a smaller picture is tried: 0.75 of each side. */
const STEP = 0.75 ** 2;
/** Milliseconds a frame may take before a smaller picture is worth trying. */
const SLOW_MS = 21;
/** Above this a still is better than a slideshow. */
const HOPELESS_MS = 125;
/** A smaller picture has to cut the frame time to this share of what it was, or it didn't help. */
const HELPED = 0.85;
/** A sample is this many frames, or as many as fit in this time. */
const SAMPLE_FRAMES = 40;
const SAMPLE_MS = 1500;

/** Counts a canvas's frames and says how many pixels it should draw. */
export interface Pacer {
  /** Counts one frame, `elapsed` milliseconds after the one before. */
  frame(elapsed: number): void;
  /** How many pixels to draw in total where `available` device pixels are on screen. */
  pixels(available: number): number;
}

/**
 * Starts at the most pixels, and tries fewer once two samples in a row are slow.
 *
 * @param onHopeless - Called once, when even the smallest picture is too slow to watch.
 */
export function createPacer(onHopeless: (cause: Error) => void): Pacer {
  let limit = MOST_PIXELS;
  let drawn = MOST_PIXELS;
  let mostAvailable = 0;
  let sample: number[] = [];
  let slowBefore = false;
  let gapBefore = false;
  /** A smaller picture on probation: the limit to go back to, and the frame time to beat. */
  let trial: { from: number; pace: number } | undefined;
  let settled = false;

  /** Stops measuring, for good when the pace is hopeless. */
  function settle(pace: number) {
    settled = true;
    if (pace <= HOPELESS_MS) return;
    mostAvailable = Number.POSITIVE_INFINITY;
    onHopeless(new Error(`A frame takes ${Math.round(pace)} ms here, too slow to watch.`));
  }

  function judge(pace: number) {
    const tried = trial;
    trial = undefined;
    if (tried && pace > tried.pace * HELPED) {
      // The screen or the processor sets this pace, so a smaller picture only looks worse.
      limit = tried.from;
      settle(tried.pace);
      return;
    }
    // One slow sample is a slide loading. Two in a row is the picture.
    const slow = pace > SLOW_MS;
    const slowTwice = slow && slowBefore;
    slowBefore = slow && !slowTwice;
    if (!slowTwice) return;
    if (drawn > FEWEST_PIXELS) {
      trial = { from: limit, pace };
      limit = Math.max(FEWEST_PIXELS, drawn * STEP);
    } else if (pace > HOPELESS_MS) settle(pace);
  }

  /** What a smaller window showed about this machine may not hold in a larger one. */
  function startOver() {
    if (trial) limit = trial.from;
    trial = undefined;
    sample = [];
    slowBefore = false;
    gapBefore = false;
    settled = false;
  }

  return {
    frame(elapsed) {
      if (settled) return;
      // One long gap is a busy page. Two in a row is a machine without a GPU.
      const gap = elapsed > SAMPLE_MS;
      if (gap && gapBefore) settle(elapsed);
      gapBefore = gap;
      if (gap) return;
      sample.push(elapsed);
      const total = sample.reduce((sum, ms) => sum + ms, 0);
      if (sample.length < SAMPLE_FRAMES && total < SAMPLE_MS) return;
      const pace = sample.sort((a, b) => a - b)[sample.length >> 1] ?? 0;
      sample = [];
      judge(pace);
    },
    pixels(available) {
      if (available > mostAvailable) {
        mostAvailable = available;
        startOver();
      }
      drawn = Math.min(limit, available);
      return drawn;
    },
  };
}
