/** All cues use seconds until the track meets the host clock. */
import { duration, ease, gsap, stagger } from "../tokens";

const { base, quick, slow, long } = duration;
const sweep = gsap.parseEase(ease.draw);
const land = gsap.parseEase(ease.land);
const soft = gsap.parseEase(ease.soft);
const heavy = gsap.parseEase(ease.heavy);
const gather = 0.14;
const wordGap = stagger / 3;
const firstHeadline = quick;
const firstLine = base + stagger;
const lastLine = firstLine + quick;

/** Latest landing, even on a dense list. */
export const end = lastLine + slow;

/** Start chart drawing while the last lines are leaving. */
export const release = base - stagger;

function progress(time: number, start: number, length: number) {
  return Math.max(0, Math.min(1, (time - start) / length));
}

/** A reading-order wave with a fixed maximum spread. */
export function delay(index: number, count: number, word: boolean) {
  return index * Math.min(word ? wordGap : stagger, quick / Math.max(1, count - 1));
}

/** Signed distance from rest. Back flips the travel and compresses the beat. */
export function typeOffset(time: number, arriving: boolean, heading: boolean, lag: number) {
  if (arriving) return 1 - soft(progress(time, (heading ? firstHeadline : firstLine) + lag, slow));
  const t = progress(time, (heading ? 0 : quick) + lag, base);
  // A small downward intake makes the lift visible before the steep part of the sweep.
  return gather * Math.sin(Math.PI * t) - sweep(t);
}

/** Figures exchange weight while both are in view. */
export function figurePose(time: number, arriving: boolean, alone: boolean) {
  const start = alone || !arriving ? 0 : release;
  const travel = heavy(progress(time, start, end - start));
  // Full scenes contain their own headlines. Exchange them during the lift, in one short beat.
  const mix = alone ? sweep(progress(time, quick, stagger)) : land(progress(time, start, slow));
  return arriving ? { offset: 1 - travel, alpha: mix } : { offset: -travel, alpha: 1 - mix };
}

/** The common object sets off on the first frame. */
export function flight(time: number) {
  return heavy(progress(time, 0, long));
}
