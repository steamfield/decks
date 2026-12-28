/** Chooses how many pixels a live canvas draws, from how long its frames take. */

export interface Pacer {
  /** Counts one frame, `elapsed` milliseconds after the one before. */
  frame(elapsed: number): void;
  /** How many pixels to draw in total where `available` device pixels are on screen. */
  pixels(available: number): number;
}

/** @param onHopeless - Called once, when even the smallest picture is too slow to watch. */
export function createPacer(_onHopeless: (cause: Error) => void): Pacer {
  throw new Error("not implemented");
}
