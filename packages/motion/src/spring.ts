/** One spring as a curve for gsap and for CSS, so a move feels the same in both. */

/** A spring ready to use: an ease for gsap, a timing function for CSS, and its length. */
export interface Spring {
  /** The name to pass as a gsap `ease`. */
  readonly ease: string;
  /** A CSS `linear()` timing function with the same shape. */
  readonly css: string;
  /** Seconds, as passed in. */
  readonly duration: number;
}

/**
 * Makes a spring that starts from rest and lands exactly on its target at `duration`.
 *
 * @param options.bounce - 0 never passes the target; values towards 1 swing past it more.
 * @param options.duration - Seconds.
 * @throws {Error} When `bounce` is outside 0 to 1 (1 excluded) or `duration` is not positive.
 */
export function spring(_options: { bounce?: number; duration: number }): Spring {
  throw new Error("not implemented");
}
