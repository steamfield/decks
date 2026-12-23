/** One spring as a curve for gsap and for CSS, so a move feels the same in both. */

import { gsap } from "gsap";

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
export function spring({ bounce = 0, duration }: { bounce?: number; duration: number }): Spring {
  if (!Number.isFinite(duration) || duration <= 0)
    throw new Error(`Invalid duration ${duration}. Use a positive number of seconds.`);
  if (!(bounce >= 0 && bounce < 1))
    throw new Error(`Invalid bounce ${bounce}. Use a number from 0 up to but excluding 1.`);
  return sampledSpring(`deckSpring-${bounce}`, duration, 8, bounce);
}

/** Sample the damped unit step once so CSS and gsap interpolate identical segments. */
export function sampledSpring(
  ease: string,
  duration: number,
  decay: number,
  bounce: number,
): Spring {
  const frequency = 20 * bounce;
  function position(t: number) {
    const phase = frequency * t;
    const displacement =
      frequency === 0 ? 1 + decay * t : Math.cos(phase) + decay * (Math.sin(phase) / frequency);
    return 1 - Math.exp(-decay * t) * displacement;
  }
  const end = position(1);
  const intervals = 50;
  const samples = Array.from({ length: intervals + 1 }, (_, i) =>
    Number((position(i / intervals) / end).toFixed(6)),
  );
  gsap.registerEase(ease, (t: number) => {
    const x = t * intervals;
    const i = Math.floor(x);
    const a = samples[i] ?? 1;
    return a + ((samples[i + 1] ?? 1) - a) * (x - i);
  });
  return { ease, duration, css: `linear(${samples.join(", ")})` };
}
