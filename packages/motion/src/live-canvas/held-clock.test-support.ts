/**
 * Holds gsap's ticker still, so that only a test moves it. gsap takes its clock once, when it is
 * loaded, so this has to be the first import of a file that loads gsap in any other way.
 */
const realNow = Date.now;
let now = realNow();

Date.now = () => now;
const { gsap } = await import("gsap");
Date.now = realNow;

/** Runs one frame of gsap's ticker, `elapsed` milliseconds after the one before. */
export function tickerFrame(elapsed: number): void {
  now += elapsed;
  gsap.ticker.tick();
}
