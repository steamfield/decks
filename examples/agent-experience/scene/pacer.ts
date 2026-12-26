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
  /** Counts one frame. Returns true when the width has changed. */
  frame(elapsed: number): boolean;
  /** @param native - The device pixels available. */
  width(native: number): number;
}

/** @param onHopeless - Called once when even the smallest picture is too slow to watch. */
export function createPacer(onHopeless: (cause: Error) => void): Pacer {
  let limit = WIDEST;
  let frames: number[] = [];
  let slowBefore = false;
  let trial: { from: number; pace: number } | undefined;
  let settled = false;

  function judge(pace: number): boolean {
    if (trial) {
      const { from, pace: before } = trial;
      trial = undefined;
      if (pace > before * 0.85) {
        // The screen, not the picture, sets this pace.
        limit = from;
        settled = true;
        return true;
      }
    }
    // One slow sample is a slide loading. Two in a row is the picture.
    const slow = pace > SLOW;
    const again = slow && slowBefore;
    slowBefore = slow && !again;
    if (!again) return false;
    if (limit <= NARROWEST) {
      if (pace > HOPELESS) {
        settled = true;
        onHopeless(
          new Error(`The room draws only ${Math.round(1000 / pace)} frames a second here.`),
        );
      }
      return false;
    }
    trial = { from: limit, pace };
    limit = Math.max(NARROWEST, Math.round(limit * STEP));
    console.info(`Room: ${Math.round(pace)} ms a frame, trying ${limit} px wide.`);
    return true;
  }

  return {
    frame(elapsed) {
      // A long gap is a hidden window or a busy page, not a slow picture.
      if (settled || elapsed > SAMPLE_MS) return false;
      frames.push(elapsed);
      const total = frames.reduce((sum, ms) => sum + ms, 0);
      if (frames.length < SAMPLE_FRAMES && total < SAMPLE_MS) return false;
      const pace = frames.sort((a, b) => a - b)[frames.length >> 1] ?? 0;
      frames = [];
      return judge(pace);
    },
    width(native) {
      limit = Math.min(limit, Math.max(NARROWEST, native));
      return Math.min(limit, native);
    },
  };
}
