/** Chooses how many pixels wide the room is drawn, from how fast frames are coming. */

/** Wider than this is not visibly sharper once a projector is done with it. */
const WIDEST = 2560;
const NARROWEST = 1280;
const STEP = 0.75;
/** Milliseconds a frame may take before a smaller picture is worth trying. */
const SLOW = 21;
/** Below this pace at the smallest size, a still is better than a slideshow. */
const HOPELESS = 125;
const SAMPLE_FRAMES = 40;
const SAMPLE_MS = 1500;

export interface Pacer {
  /** Counts one frame. Slow ones lower the width. */
  frame(elapsed: number): void;
  /** How wide to draw where `native` device pixels are available. */
  width(native: number): number;
}

/** @param onHopeless - Called once when even the smallest picture is too slow to watch. */
export function createPacer(onHopeless: (cause: Error) => void): Pacer {
  let limit = WIDEST;
  let drawn = WIDEST;
  let widest = 0;
  let frames: number[] = [];
  let slowBefore = false;
  let gapBefore = false;
  let trial: { from: number; pace: number } | undefined;
  let settled = false;

  function judge(pace: number) {
    if (trial) {
      const { from, pace: before } = trial;
      trial = undefined;
      if (pace > before * 0.85) {
        // The screen, not the picture, sets this pace.
        limit = from;
        settle(before);
        return;
      }
    }
    // One slow sample is a slide loading. Two in a row is the picture.
    const slow = pace > SLOW;
    const again = slow && slowBefore;
    slowBefore = slow && !again;
    if (!again) return;
    if (drawn <= NARROWEST) {
      if (pace > HOPELESS) settle(pace);
      return;
    }
    trial = { from: limit, pace };
    limit = Math.max(NARROWEST, Math.round(drawn * STEP));
    console.info(`Room: ${Math.round(pace)} ms a frame, trying ${limit} px wide.`);
  }

  function settle(pace: number) {
    settled = true;
    if (pace <= HOPELESS) return;
    widest = Number.POSITIVE_INFINITY;
    onHopeless(new Error(`The room takes ${Math.round(pace)} ms to draw a frame here.`));
  }

  /** What a smaller window showed about this machine may not hold in a larger one. */
  function startOver() {
    if (trial) limit = trial.from;
    trial = undefined;
    frames = [];
    slowBefore = false;
    gapBefore = false;
    settled = false;
  }

  return {
    frame(elapsed) {
      if (settled) return;
      // One long gap is a hidden window or a busy page. Two in a row is a machine without a GPU.
      const gap = elapsed > SAMPLE_MS;
      if (gap && gapBefore) settle(elapsed);
      gapBefore = gap;
      if (gap) return;
      frames.push(elapsed);
      const total = frames.reduce((sum, ms) => sum + ms, 0);
      if (frames.length < SAMPLE_FRAMES && total < SAMPLE_MS) return;
      const pace = frames.sort((a, b) => a - b)[frames.length >> 1] ?? 0;
      frames = [];
      judge(pace);
    },
    width(native) {
      if (native > widest) {
        widest = native;
        startOver();
      }
      drawn = Math.round(Math.min(limit, native));
      return drawn;
    },
  };
}
