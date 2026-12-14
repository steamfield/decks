/**
 * Which step blocks of a diagram show at a click, and how each part looks: hidden, current, or
 * stepped back.
 */

/** How a diagram part looks at a click. `shown` parts are plain, as at click 0. */
export type PartState = "hidden" | "current" | "earlier" | "shown";

/**
 * The newest block shown at a click: block 0 from click 0, block `k` from click `at + k - 1`,
 * and never past the last block.
 *
 * @throws {Error} When `at` is not a whole number from 1.
 */
export function shownBlock(clicks: number, at: number, blockCount: number): number {
  if (!Number.isInteger(at) || at < 1)
    throw new Error(`Mermaid at must be a whole number from 1, got ${at}`);
  return Math.min(blockCount - 1, Math.max(0, clicks - at + 1));
}

/**
 * How a part of `block` looks when `shown` is the newest block on screen. Nothing steps back
 * while only block 0 is shown.
 */
export function partState(block: number, shown: number): PartState {
  if (block > shown) return "hidden";
  if (shown === 0) return "shown";
  return block === shown ? "current" : "earlier";
}
